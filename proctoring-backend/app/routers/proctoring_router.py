import logging
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, BackgroundTasks, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.security import get_current_student
from app.core.redis_client import SessionStateManager
from app.models.student import Student
from app.models.session import ExamSession, SessionStatus, EventType, Severity
from app.schemas.schemas import BrowserEventRequest, SnapshotResponse
from app.services.face_service import FaceService
from app.services.ai_service import AIDetectionService
from app.services.storage_service import StorageService
from app.services.score_service import ScoreService
from app.core.config import get_settings

router = APIRouter(prefix="/proctoring", tags=["Proctoring"])
logger = logging.getLogger(__name__)
settings = get_settings()


async def _get_active_session(
    session_id: int,
    student: Student,
    db: AsyncSession,
) -> ExamSession:
    """Helper: obtiene sesión activa y valida pertenencia al alumno."""
    result = await db.execute(
        select(ExamSession).where(
            ExamSession.id == session_id,
            ExamSession.student_id == student.id,
            ExamSession.status == SessionStatus.ACTIVE,
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sesión activa no encontrada",
        )
    return session


# ─────────────── RF02: SNAPSHOTS MULTIMODAL ───────────────

@router.post("/{session_id}/snapshot/webcam", response_model=SnapshotResponse)
async def upload_webcam_snapshot(
    session_id: int,
    background_tasks: BackgroundTasks,
    photo: UploadFile = File(..., description="Captura de la webcam"),
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """
    RF02 + RF04: Recibe una foto de la webcam.
    - La sube a MinIO de forma inmediata.
    - Encola el análisis de IA (detección facial + YOLO) como BackgroundTask
      para no bloquear la respuesta al alumno.
    """
    await _get_active_session(session_id, student, db)

    image_bytes = await photo.read()

    # Subir evidencia a MinIO (sincrónico, rápido)
    object_name = StorageService.upload_image(
        image_bytes,
        folder=f"sessions/{session_id}/webcam",
    )

    # Registrar snapshot como evento INFO (sin penalización)
    log = await ScoreService.register_event(
        db=db,
        session_id=session_id,
        event_type=EventType.SNAPSHOT_TAKEN,
        severity=Severity.INFO,
        evidence_url=object_name,
        description="Snapshot de webcam recibido",
    )

    # Análisis de IA en background (no bloquea al alumno)
    background_tasks.add_task(
        _analyze_webcam_snapshot,
        session_id=session_id,
        student_embedding=student.face_embedding,
        object_name=object_name,
        image_bytes=image_bytes,
    )

    return SnapshotResponse(
        snapshot_id=log.id,
        session_id=session_id,
        analysis_queued=True,
        message="Snapshot recibido. Análisis en proceso.",
    )


async def _analyze_webcam_snapshot(
    session_id: int,
    student_embedding: list,
    object_name: str,
    image_bytes: bytes,
):
    """
    BackgroundTask: Análisis completo del snapshot.
    1. Verifica que el alumno siga siendo la misma persona (re-identificación).
    2. Detecta objetos prohibidos con YOLO.
    3. Registra los eventos correspondientes.
    """
    from app.core.database import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        try:
            # 1. Verificar identidad continua
            if student_embedding:
                verification = FaceService.verify_identity(
                    live_image_bytes=image_bytes,
                    reference_embedding=student_embedding,
                    threshold=settings.FACE_SIMILARITY_THRESHOLD,
                )
                face_count = verification.get("face_count", 0)

                if face_count == 0:
                    await ScoreService.register_event(
                        db=db,
                        session_id=session_id,
                        event_type=EventType.FACE_ABSENT,
                        severity=Severity.MEDIUM,
                        evidence_url=object_name,
                        description="Rostro no detectado en el snapshot",
                    )
                elif not verification["verified"]:
                    await ScoreService.register_event(
                        db=db,
                        session_id=session_id,
                        event_type=EventType.IDENTITY_FAILED,
                        severity=Severity.HIGH,
                        evidence_url=object_name,
                        ai_metadata={"similarity_score": verification["similarity_score"]},
                        description=f"No coincide con el alumno registrado (score: {verification['similarity_score']:.2f})",
                    )
                elif face_count > 1:
                    await ScoreService.register_event(
                        db=db,
                        session_id=session_id,
                        event_type=EventType.SECOND_FACE_DETECTED,
                        severity=Severity.HIGH,
                        evidence_url=object_name,
                        ai_metadata={"face_count": face_count},
                        description=f"Se detectaron {face_count} personas",
                    )

            # 2. Detección de objetos con YOLO
            analysis = AIDetectionService.analyze_image(image_bytes)
            if not analysis.get("error"):
                events = AIDetectionService.get_severity_events(analysis)
                for event in events:
                    await ScoreService.register_event(
                        db=db,
                        session_id=session_id,
                        event_type=event["event_type"],
                        severity=event["severity"],
                        evidence_url=object_name,
                        ai_metadata=event.get("ai_metadata"),
                        description=event.get("description"),
                    )

            await db.commit()
        except Exception as e:
            logger.error(f"Error en análisis background de sesión {session_id}: {e}")
            await db.rollback()


@router.post("/{session_id}/snapshot/screen", response_model=SnapshotResponse)
async def upload_screen_snapshot(
    session_id: int,
    background_tasks: BackgroundTasks,
    screenshot: UploadFile = File(..., description="Captura de pantalla completa"),
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """
    RF02: Recibe captura de pantalla completa.
    Se almacena como evidencia. El análisis de contenido se puede
    implementar aquí en fases futuras (OCR, detección de apps externas, etc.).
    """
    await _get_active_session(session_id, student, db)

    image_bytes = await screenshot.read()
    object_name = StorageService.upload_image(
        image_bytes,
        folder=f"sessions/{session_id}/screen",
    )

    log = await ScoreService.register_event(
        db=db,
        session_id=session_id,
        event_type=EventType.SNAPSHOT_TAKEN,
        severity=Severity.INFO,
        evidence_url=object_name,
        description="Captura de pantalla recibida",
    )

    return SnapshotResponse(
        snapshot_id=log.id,
        session_id=session_id,
        analysis_queued=False,
        message="Screenshot almacenado correctamente.",
    )


# ─────────────── RF03: EVENTOS DEL NAVEGADOR ───────────────

BROWSER_EVENT_SEVERITY = {
    EventType.TAB_CHANGE: Severity.MEDIUM,
    EventType.WINDOW_RESIZE: Severity.LOW,
    EventType.COPY_PASTE_USED: Severity.MEDIUM,
    EventType.FULLSCREEN_EXIT: Severity.MEDIUM,
    EventType.SCREEN_SHARE_DISABLED: Severity.HIGH,
}

BROWSER_EVENT_DESCRIPTIONS = {
    EventType.TAB_CHANGE: "El alumno cambió de pestaña o perdió el foco",
    EventType.WINDOW_RESIZE: "La ventana del examen fue redimensionada",
    EventType.COPY_PASTE_USED: "Se usó el comando de copiar/pegar",
    EventType.FULLSCREEN_EXIT: "El alumno salió del modo pantalla completa",
    EventType.SCREEN_SHARE_DISABLED: "El compartido de pantalla fue desactivado",
}


@router.post("/browser-event")
async def register_browser_event(
    data: BrowserEventRequest,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """
    RF03: Registra eventos del navegador (cambio de pestaña,
    resize de ventana, uso de teclas prohibidas, etc.).
    """
    await _get_active_session(data.session_id, student, db)

    severity = BROWSER_EVENT_SEVERITY.get(data.event_type, Severity.LOW)
    description = BROWSER_EVENT_DESCRIPTIONS.get(data.event_type, str(data.event_type))

    log = await ScoreService.register_event(
        db=db,
        session_id=data.session_id,
        event_type=data.event_type,
        severity=severity,
        ai_metadata=data.metadata,
        description=description,
    )

    # Obtener score actualizado
    current_score = await SessionStateManager.get_confidence_score(data.session_id)

    return {
        "event_registered": True,
        "event_type": data.event_type,
        "severity": severity,
        "points_deducted": log.points_deducted,
        "current_score": current_score,
        "session_blocked": current_score <= 0,
    }


@router.get("/{session_id}/score")
async def get_current_score(
    session_id: int,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """Retorna el score de confianza actual de la sesión (desde Redis)."""
    await _get_active_session(session_id, student, db)
    score = await SessionStateManager.get_confidence_score(session_id)
    return {"session_id": session_id, "confidence_score": score}

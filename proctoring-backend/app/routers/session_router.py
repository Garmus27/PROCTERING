import logging
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.security import get_current_student
from app.core.redis_client import SessionStateManager
from app.models.student import Student
from app.models.student import Exam
from app.models.session import ExamSession, SessionStatus
from app.schemas.schemas import (
    SessionCreate, SessionOut, IdentityVerificationResponse, SessionReportOut
)
from app.services.face_service import FaceService
from app.services.score_service import ScoreService
from app.core.config import get_settings

router = APIRouter(prefix="/sessions", tags=["Sesiones de examen"])
logger = logging.getLogger(__name__)
settings = get_settings()


@router.post("/create", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
async def create_session(
    data: SessionCreate,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """
    Crea una nueva sesión de examen.
    El alumno debe aceptar términos y condiciones (data.terms_accepted=True).
    """
    if not student.biometric_consent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Se requiere consentimiento biométrico para rendir exámenes"
        )
    if not student.face_embedding:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Debe subir su foto de referencia antes de iniciar un examen"
        )

    # Verificar que el examen existe y está activo
    exam_result = await db.execute(select(Exam).where(Exam.id == data.exam_id, Exam.is_active == True))
    exam = exam_result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Examen no encontrado")

    # Verificar ventana de tiempo del examen
    now = datetime.now(timezone.utc)
    if exam.available_from and now < exam.available_from:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El examen aún no está disponible")
    if exam.available_until and now > exam.available_until:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El examen ya no está disponible")

    # Verificar que no haya una sesión activa para el mismo examen
    existing = await db.execute(
        select(ExamSession).where(
            ExamSession.student_id == student.id,
            ExamSession.exam_id == data.exam_id,
            ExamSession.status.in_([SessionStatus.ACTIVE, SessionStatus.PAUSED]),
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya tienes una sesión activa para este examen"
        )

    session = ExamSession(
        student_id=student.id,
        exam_id=data.exam_id,
        status=SessionStatus.PENDING,
        browser_metadata=data.browser_metadata,
        terms_accepted=True,
        terms_accepted_at=datetime.now(timezone.utc),
    )
    db.add(session)
    await db.flush()
    await db.refresh(session)
    return session


@router.post("/{session_id}/verify-identity", response_model=IdentityVerificationResponse)
async def verify_identity(
    session_id: int,
    webcam_photo: UploadFile = File(..., description="Captura de la webcam para verificar identidad"),
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """
    RF01: Verificación biométrica inicial.
    Compara la foto de la webcam con el embedding de referencia almacenado.
    Si pasa, activa la sesión.
    """
    result = await db.execute(
        select(ExamSession).where(
            ExamSession.id == session_id,
            ExamSession.student_id == student.id,
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesión no encontrada")

    if session.status != SessionStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"La sesión está en estado '{session.status}', no se puede verificar"
        )

    image_bytes = await webcam_photo.read()

    # Verificar identidad contra embedding almacenado
    verification = FaceService.verify_identity(
        live_image_bytes=image_bytes,
        reference_embedding=student.face_embedding,
        threshold=settings.FACE_SIMILARITY_THRESHOLD,
    )

    if verification.get("error"):
        return IdentityVerificationResponse(
            verified=False,
            similarity_score=0.0,
            message=f"Error en verificación: {verification['error']}",
            session_id=session_id,
        )

    if verification["verified"]:
        # Activar sesión
        session.status = SessionStatus.ACTIVE
        session.start_time = datetime.now(timezone.utc)
        session.identity_verified = True
        session.identity_verification_score = verification["similarity_score"]

        # Inicializar estado en Redis
        await SessionStateManager.set_session_state(session_id, {
            "status": "active",
            "confidence_score": 100,
            "student_id": student.id,
            "last_heartbeat": datetime.now(timezone.utc).isoformat(),
        })

        await db.flush()
        logger.info(f"Sesión {session_id} verificada y activada para alumno {student.id}")
        return IdentityVerificationResponse(
            verified=True,
            similarity_score=verification["similarity_score"],
            message="Identidad verificada correctamente. El examen puede comenzar.",
            session_id=session_id,
        )
    else:
        logger.warning(
            f"Verificación fallida para sesión {session_id}. "
            f"Distancia: {verification['distance']:.3f}"
        )
        return IdentityVerificationResponse(
            verified=False,
            similarity_score=verification["similarity_score"],
            message="No se pudo verificar tu identidad. Asegurate de estar bien iluminado y mirando a la cámara.",
            session_id=session_id,
        )


@router.post("/{session_id}/finish")
async def finish_session(
    session_id: int,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """Finaliza la sesión del examen y genera el reporte preliminar."""
    session = await ScoreService.finalize_session(db, session_id)
    return {
        "message": "Sesión finalizada",
        "session_id": session_id,
        "final_score": session.confidence_score,
        "status": session.status,
    }


@router.get("/{session_id}/report", response_model=SessionReportOut)
async def get_session_report(
    session_id: int,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """RF06: Reporte de integridad final con score y todas las incidencias."""
    from sqlalchemy.orm import selectinload
    result = await db.execute(
        select(ExamSession)
        .where(ExamSession.id == session_id, ExamSession.student_id == student.id)
        .options(
            selectinload(ExamSession.student),
            selectinload(ExamSession.exam),
            selectinload(ExamSession.proctoring_logs),
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesión no encontrada")

    report = await ScoreService.generate_report(db, session_id)
    return report

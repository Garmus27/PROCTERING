import math
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.security import get_current_admin
from app.models.student import Student, Exam, RigorLevel
from app.models.session import ExamSession, ProctoringLog
from app.schemas.schemas import (
    ExamOut, ExamCreate, ExamUpdate,
    SessionListItem, PaginatedSessions,
    SessionReportOut, ProctoringLogOut,
)
from app.services.storage_service import StorageService

router = APIRouter(prefix="/admin", tags=["Admin"])
logger = logging.getLogger(__name__)


# ─────────────────────── SESIONES ───────────────────────

@router.get("/sessions", response_model=PaginatedSessions)
async def list_sessions(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status_filter: Optional[str] = Query(None, alias="status"),
    exam_id: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: Student = Depends(get_current_admin),
):
    """Lista paginada de todas las sesiones con datos de alumno y examen."""
    q = (
        select(ExamSession)
        .options(
            selectinload(ExamSession.student),
            selectinload(ExamSession.exam),
        )
        .order_by(ExamSession.created_at.desc())
    )

    if status_filter:
        q = q.where(ExamSession.status == status_filter)
    if exam_id:
        q = q.where(ExamSession.exam_id == exam_id)

    # Contar total
    count_q = select(func.count()).select_from(q.subquery())
    total_result = await db.execute(count_q)
    total = total_result.scalar_one()

    # Paginar
    offset = (page - 1) * page_size
    result = await db.execute(q.offset(offset).limit(page_size))
    sessions = result.scalars().all()

    items = [
        SessionListItem(
            id=s.id,
            student_id=s.student_id,
            student_name=s.student.full_name,
            student_email=s.student.email,
            exam_id=s.exam_id,
            exam_title=s.exam.title,
            status=s.status,
            confidence_score=s.confidence_score,
            identity_verified=s.identity_verified,
            start_time=s.start_time,
            end_time=s.end_time,
            created_at=s.created_at,
        )
        for s in sessions
    ]

    return PaginatedSessions(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=math.ceil(total / page_size) if total > 0 else 1,
    )


@router.get("/sessions/{session_id}", response_model=SessionReportOut)
async def get_session_detail(
    session_id: int,
    db: AsyncSession = Depends(get_db),
    _: Student = Depends(get_current_admin),
):
    """Detalle completo de una sesión con logs y URLs de evidencia firmadas."""
    result = await db.execute(
        select(ExamSession)
        .options(
            selectinload(ExamSession.student),
            selectinload(ExamSession.exam),
            selectinload(ExamSession.proctoring_logs),
        )
        .where(ExamSession.id == session_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesión no encontrada")

    logs = session.proctoring_logs
    high = sum(1 for l in logs if l.severity == "high")
    medium = sum(1 for l in logs if l.severity == "medium")
    low = sum(1 for l in logs if l.severity == "low")

    # Generar URLs firmadas para evidencias
    logs_out = []
    for log in sorted(logs, key=lambda l: l.occurred_at):
        evidence_url = None
        if log.evidence_url:
            evidence_url = StorageService.get_presigned_url(log.evidence_url, expiry_hours=2)
        logs_out.append(
            ProctoringLogOut(
                id=log.id,
                event_type=log.event_type,
                severity=log.severity,
                evidence_url=evidence_url,
                ai_metadata=log.ai_metadata,
                points_deducted=log.points_deducted,
                score_after=log.score_after,
                description=log.description,
                occurred_at=log.occurred_at,
            )
        )

    return SessionReportOut(
        session_id=session.id,
        student_name=session.student.full_name,
        exam_title=session.exam.title,
        confidence_score=session.confidence_score,
        status=session.status,
        start_time=session.start_time,
        end_time=session.end_time,
        total_incidents=len(logs),
        high_severity_count=high,
        medium_severity_count=medium,
        low_severity_count=low,
        logs=logs_out,
    )


# ─────────────────────── EXÁMENES ───────────────────────

@router.get("/exams", response_model=list[ExamOut])
async def list_exams(
    include_inactive: bool = Query(False),
    db: AsyncSession = Depends(get_db),
    _: Student = Depends(get_current_admin),
):
    """Lista todos los exámenes (incluye inactivos si se solicita)."""
    q = select(Exam).order_by(Exam.created_at.desc())
    if not include_inactive:
        q = q.where(Exam.is_active.is_(True))
    result = await db.execute(q)
    return result.scalars().all()


@router.post("/exams", response_model=ExamOut, status_code=status.HTTP_201_CREATED)
async def create_exam(
    data: ExamCreate,
    db: AsyncSession = Depends(get_db),
    _: Student = Depends(get_current_admin),
):
    """Crea un nuevo examen."""
    try:
        rigor = RigorLevel(data.rigor_level)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"rigor_level inválido. Valores permitidos: {[e.value for e in RigorLevel]}",
        )

    exam = Exam(
        title=data.title,
        description=data.description,
        duration_minutes=data.duration_minutes,
        available_from=data.available_from,
        available_until=data.available_until,
        rigor_level=rigor,
        require_face_detection=data.require_face_detection,
        require_screen_share=data.require_screen_share,
        block_on_phone_detection=data.block_on_phone_detection,
        block_on_second_face=data.block_on_second_face,
        is_active=True,
    )
    db.add(exam)
    await db.commit()
    await db.refresh(exam)
    return exam


@router.patch("/exams/{exam_id}", response_model=ExamOut)
async def update_exam(
    exam_id: int,
    data: ExamUpdate,
    db: AsyncSession = Depends(get_db),
    _: Student = Depends(get_current_admin),
):
    """Actualiza parcialmente un examen."""
    result = await db.execute(select(Exam).where(Exam.id == exam_id))
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Examen no encontrado")

    update_data = data.model_dump(exclude_unset=True)
    if "rigor_level" in update_data:
        try:
            update_data["rigor_level"] = RigorLevel(update_data["rigor_level"])
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"rigor_level inválido. Valores permitidos: {[e.value for e in RigorLevel]}",
            )

    for key, value in update_data.items():
        setattr(exam, key, value)

    await db.commit()
    await db.refresh(exam)
    return exam


@router.delete("/exams/{exam_id}", status_code=status.HTTP_204_NO_CONTENT)
async def deactivate_exam(
    exam_id: int,
    db: AsyncSession = Depends(get_db),
    _: Student = Depends(get_current_admin),
):
    """Desactiva un examen (soft delete — no elimina registros históricos)."""
    result = await db.execute(select(Exam).where(Exam.id == exam_id))
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Examen no encontrado")

    exam.is_active = False
    await db.commit()

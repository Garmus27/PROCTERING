import logging
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.session import (
    ExamSession, ProctoringLog, SessionStatus, EventType, Severity
)
from app.core.redis_client import SessionStateManager
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# Mapa de penalización por severidad
PENALTY_MAP = {
    Severity.HIGH: settings.PENALTY_HIGH,
    Severity.MEDIUM: settings.PENALTY_MEDIUM,
    Severity.LOW: settings.PENALTY_LOW,
    Severity.INFO: 0,
}

# Eventos que deben bloquear la sesión inmediatamente
BLOCKING_EVENTS = {
    EventType.PHONE_DETECTED,
    EventType.SECOND_FACE_DETECTED,
    EventType.SCREEN_SHARE_DISABLED,
}


class ScoreService:

    @staticmethod
    async def register_event(
        db: AsyncSession,
        session_id: int,
        event_type: EventType,
        severity: Severity,
        evidence_url: str | None = None,
        ai_metadata: dict | None = None,
        description: str | None = None,
    ) -> ProctoringLog:
        """
        Registra un evento de proctoring, aplica la penalización y
        actualiza el score en Redis y PostgreSQL.
        """
        points_deducted = PENALTY_MAP.get(severity, 0)

        # Actualizar score en Redis (fuente de verdad en tiempo real)
        new_score = await SessionStateManager.deduct_score(session_id, points_deducted)

        # Verificar si el evento debe bloquear la sesión
        should_block = (
            event_type in BLOCKING_EVENTS
            or new_score <= 0
        )

        # Crear log en PostgreSQL
        log = ProctoringLog(
            session_id=session_id,
            event_type=event_type,
            severity=severity,
            evidence_url=evidence_url,
            ai_metadata=ai_metadata,
            points_deducted=points_deducted,
            score_after=new_score,
            description=description,
        )
        db.add(log)

        # Actualizar score en la sesión de DB
        result = await db.execute(
            select(ExamSession).where(ExamSession.id == session_id)
        )
        session = result.scalar_one_or_none()
        if session:
            session.confidence_score = new_score
            if should_block:
                session.status = SessionStatus.BLOCKED
                session.end_time = datetime.now(timezone.utc)
                logger.warning(
                    f"Sesión {session_id} BLOQUEADA por evento {event_type} "
                    f"(score: {new_score})"
                )

        await db.flush()
        await db.refresh(log)
        return log

    @staticmethod
    async def generate_report(db: AsyncSession, session_id: int) -> dict:
        """Genera el reporte final de integridad de la sesión."""
        result = await db.execute(
            select(ExamSession).where(ExamSession.id == session_id)
        )
        session = result.scalar_one_or_none()
        if not session:
            return {}

        logs_result = await db.execute(
            select(ProctoringLog).where(ProctoringLog.session_id == session_id)
            .order_by(ProctoringLog.occurred_at)
        )
        logs = logs_result.scalars().all()

        high_count = sum(1 for l in logs if l.severity == Severity.HIGH)
        medium_count = sum(1 for l in logs if l.severity == Severity.MEDIUM)
        low_count = sum(1 for l in logs if l.severity == Severity.LOW)

        return {
            "session_id": session_id,
            "student_name": session.student.full_name if session.student else "N/A",
            "exam_title": session.exam.title if session.exam else "N/A",
            "confidence_score": session.confidence_score,
            "status": session.status,
            "start_time": session.start_time,
            "end_time": session.end_time,
            "total_incidents": len([l for l in logs if l.severity != Severity.INFO]),
            "high_severity_count": high_count,
            "medium_severity_count": medium_count,
            "low_severity_count": low_count,
            "logs": logs,
        }

    @staticmethod
    async def finalize_session(db: AsyncSession, session_id: int) -> ExamSession:
        """Finaliza la sesión normalmente y persiste el score final desde Redis."""
        result = await db.execute(
            select(ExamSession).where(ExamSession.id == session_id)
        )
        session = result.scalar_one_or_none()
        if not session:
            raise ValueError(f"Sesión {session_id} no encontrada")

        final_score = await SessionStateManager.get_confidence_score(session_id)
        session.confidence_score = final_score
        if session.status not in (SessionStatus.BLOCKED,):
            session.status = SessionStatus.FINISHED
        session.end_time = datetime.now(timezone.utc)

        # Limpiar estado de Redis
        await SessionStateManager.delete_session(session_id)

        await db.flush()
        return session

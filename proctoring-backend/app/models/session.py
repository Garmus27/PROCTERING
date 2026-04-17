import enum
from datetime import datetime, timezone
from sqlalchemy import (
    String, Integer, Float, DateTime, Text,
    ForeignKey, Enum as SAEnum, JSON, Boolean
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class SessionStatus(str, enum.Enum):
    PENDING = "pending"         # Creada, no iniciada
    ACTIVE = "active"           # En curso
    PAUSED = "paused"           # Pausada por desconexión
    BLOCKED = "blocked"         # Bloqueada por infracción grave
    FINISHED = "finished"       # Completada normalmente
    ABANDONED = "abandoned"     # Abandonada / timeout


class ExamSession(Base):
    __tablename__ = "exam_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id"), nullable=False, index=True)
    exam_id: Mapped[int] = mapped_column(ForeignKey("exams.id"), nullable=False, index=True)

    status: Mapped[SessionStatus] = mapped_column(
        SAEnum(SessionStatus), default=SessionStatus.PENDING
    )

    # Timing
    start_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    end_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Score de confianza (100 = perfecto, 0 = completamente bloqueado)
    confidence_score: Mapped[int] = mapped_column(Integer, default=100)

    # Metadata del navegador capturada al inicio
    browser_metadata: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    # Verificación biométrica inicial
    identity_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    identity_verification_score: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Términos y condiciones aceptados
    terms_accepted: Mapped[bool] = mapped_column(Boolean, default=False)
    terms_accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    # Relaciones
    student: Mapped["Student"] = relationship(back_populates="exam_sessions")  # noqa
    exam: Mapped["Exam"] = relationship(back_populates="exam_sessions")  # noqa
    proctoring_logs: Mapped[list["ProctoringLog"]] = relationship(back_populates="session")


class EventType(str, enum.Enum):
    # Identidad
    IDENTITY_VERIFIED = "identity_verified"
    IDENTITY_FAILED = "identity_failed"
    FACE_ABSENT = "face_absent"
    SECOND_FACE_DETECTED = "second_face_detected"

    # Objetos prohibidos
    PHONE_DETECTED = "phone_detected"
    BOOK_DETECTED = "book_detected"

    # Comportamiento del navegador
    TAB_CHANGE = "tab_change"
    WINDOW_RESIZE = "window_resize"
    COPY_PASTE_USED = "copy_paste_used"
    FULLSCREEN_EXIT = "fullscreen_exit"
    SCREEN_SHARE_DISABLED = "screen_share_disabled"

    # Conexión
    HEARTBEAT_LOST = "heartbeat_lost"
    SESSION_PAUSED = "session_paused"
    SESSION_RESUMED = "session_resumed"

    # Snapshots
    SNAPSHOT_TAKEN = "snapshot_taken"


class Severity(str, enum.Enum):
    LOW = "low"       # -5 pts
    MEDIUM = "medium" # -15 pts
    HIGH = "high"     # -50 pts / posible bloqueo
    INFO = "info"     # Sin penalización


class ProctoringLog(Base):
    __tablename__ = "proctoring_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("exam_sessions.id"), nullable=False, index=True
    )

    event_type: Mapped[EventType] = mapped_column(SAEnum(EventType), nullable=False)
    severity: Mapped[Severity] = mapped_column(SAEnum(Severity), nullable=False)

    # URL de la evidencia en MinIO/S3 (foto, screenshot)
    evidence_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # Metadata del análisis de IA (objetos detectados, bounding boxes, etc.)
    ai_metadata: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    # Puntos deducidos en este evento
    points_deducted: Mapped[int] = mapped_column(Integer, default=0)

    # Score resultante después de este evento
    score_after: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # Descripción legible del evento
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    # Relación
    session: Mapped["ExamSession"] = relationship(back_populates="proctoring_logs")

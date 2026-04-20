import enum
from datetime import datetime, timezone
from sqlalchemy import String, Integer, Float, DateTime, Text, Enum as SAEnum, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Student(Base):
    __tablename__ = "students"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)

    # Biometría - foto de referencia (DNI / carnet)
    reference_photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Embedding facial serializado como JSON (vector de 512 floats)
    face_embedding: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    biometric_consent: Mapped[bool] = mapped_column(default=False)
    biometric_consent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    is_active: Mapped[bool] = mapped_column(default=True)
    is_admin: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    # Relaciones
    exam_sessions: Mapped[list["ExamSession"]] = relationship(back_populates="student")  # noqa


class RigorLevel(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class Exam(Base):
    __tablename__ = "exams"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Ventana de tiempo en minutos
    duration_minutes: Mapped[int] = mapped_column(Integer, default=60)
    # Cuándo está disponible el examen
    available_from: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    available_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Configuración de rigor
    rigor_level: Mapped[RigorLevel] = mapped_column(SAEnum(RigorLevel), default=RigorLevel.HIGH)
    require_face_detection: Mapped[bool] = mapped_column(default=True)
    require_screen_share: Mapped[bool] = mapped_column(default=True)
    block_on_phone_detection: Mapped[bool] = mapped_column(default=True)
    block_on_second_face: Mapped[bool] = mapped_column(default=True)

    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    # Relaciones
    exam_sessions: Mapped[list["ExamSession"]] = relationship(back_populates="exam")  # noqa

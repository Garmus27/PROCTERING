"""
Script para poblar la base de datos con datos de prueba.
Ejecutar con: docker compose exec api python -m app.utils.seed_db
"""
import asyncio
import logging
from datetime import datetime, timezone, timedelta
from app.core.database import AsyncSessionLocal, create_tables
from app.core.security import get_password_hash
from app.models.student import Student, Exam, RigorLevel

logger = logging.getLogger(__name__)


async def seed():
    await create_tables()

    async with AsyncSessionLocal() as db:
        # Alumno de prueba
        student = Student(
            email="alumno@test.com",
            full_name="Juan Pérez",
            hashed_password=get_password_hash("test1234"),
            biometric_consent=True,
            biometric_consent_at=datetime.now(timezone.utc),
            is_active=True,
        )
        db.add(student)

        # Administrador de prueba
        admin = Student(
            email="admin@test.com",
            full_name="Admin Sistema",
            hashed_password=get_password_hash("admin1234"),
            biometric_consent=True,
            biometric_consent_at=datetime.now(timezone.utc),
            is_active=True,
            is_admin=True,
        )
        db.add(admin)

        # Examen de prueba - rigor alto
        exam_high = Exam(
            title="Examen Final de Matemáticas",
            description="Cálculo diferencial e integral - Tema 5",
            duration_minutes=90,
            available_from=datetime.now(timezone.utc) - timedelta(hours=1),
            available_until=datetime.now(timezone.utc) + timedelta(days=7),
            rigor_level=RigorLevel.HIGH,
            require_face_detection=True,
            require_screen_share=True,
            block_on_phone_detection=True,
            block_on_second_face=True,
            is_active=True,
        )
        db.add(exam_high)

        # Examen de prueba - rigor medio
        exam_medium = Exam(
            title="Evaluación Parcial de Historia",
            description="Unidad 3: Revolución Industrial",
            duration_minutes=60,
            available_from=datetime.now(timezone.utc) - timedelta(hours=1),
            available_until=datetime.now(timezone.utc) + timedelta(days=14),
            rigor_level=RigorLevel.MEDIUM,
            require_face_detection=True,
            require_screen_share=False,
            block_on_phone_detection=True,
            block_on_second_face=True,
            is_active=True,
        )
        db.add(exam_medium)

        await db.commit()
        logger.info("✓ Datos de prueba cargados exitosamente")
        logger.info("  Alumno: alumno@test.com / test1234")
        logger.info("  Admin:  admin@test.com / admin1234")
        logger.info(f"  Exámenes: '{exam_high.title}', '{exam_medium.title}'")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(seed())

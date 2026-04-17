from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException, status

from app.models.student import Student
from app.schemas.schemas import StudentRegister
from app.core.security import get_password_hash, verify_password, create_access_token


class AuthService:

    @staticmethod
    async def register_student(db: AsyncSession, data: StudentRegister) -> Student:
        # Verificar que el email no exista
        result = await db.execute(select(Student).where(Student.email == data.email))
        if result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ya existe una cuenta con ese email"
            )
        student = Student(
            email=data.email,
            full_name=data.full_name,
            hashed_password=get_password_hash(data.password),
        )
        db.add(student)
        await db.flush()
        await db.refresh(student)
        return student

    @staticmethod
    async def authenticate(db: AsyncSession, email: str, password: str) -> Student:
        result = await db.execute(select(Student).where(Student.email == email))
        student = result.scalar_one_or_none()
        if not student or not verify_password(password, student.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Credenciales incorrectas",
                headers={"WWW-Authenticate": "Bearer"},
            )
        if not student.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cuenta desactivada")
        return student

    @staticmethod
    async def get_student_by_id(db: AsyncSession, student_id: int) -> Optional[Student]:
        result = await db.execute(select(Student).where(Student.id == student_id))
        return result.scalar_one_or_none()

    @staticmethod
    def generate_token(student: Student) -> dict:
        from app.core.config import get_settings
        settings = get_settings()
        token = create_access_token({"sub": str(student.id)})
        return {
            "access_token": token,
            "token_type": "bearer",
            "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        }

    @staticmethod
    async def accept_biometric_consent(db: AsyncSession, student: Student) -> Student:
        student.biometric_consent = True
        student.biometric_consent_at = datetime.now(timezone.utc)
        await db.flush()
        return student

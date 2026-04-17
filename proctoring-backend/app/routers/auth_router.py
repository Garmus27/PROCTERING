import logging
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_student
from app.models.student import Student
from app.schemas.schemas import (
    StudentRegister, TokenResponse, StudentOut, BiometricConsentRequest
)
from app.services.auth_service import AuthService
from app.services.face_service import FaceService
from app.services.storage_service import StorageService

router = APIRouter(prefix="/auth", tags=["Autenticación"])
logger = logging.getLogger(__name__)


@router.post("/register", response_model=StudentOut, status_code=status.HTTP_201_CREATED)
async def register(data: StudentRegister, db: AsyncSession = Depends(get_db)):
    """Registra un nuevo alumno en el sistema."""
    student = await AuthService.register_student(db, data)
    return student


@router.post("/token", response_model=TokenResponse)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    """Login con email y contraseña. Retorna JWT Bearer token."""
    student = await AuthService.authenticate(db, form_data.username, form_data.password)
    return AuthService.generate_token(student)


@router.post("/biometric-consent")
async def accept_biometric_consent(
    data: BiometricConsentRequest,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """
    RF LEGAL: El alumno debe aceptar explícitamente el tratamiento de
    datos biométricos antes de poder subir su foto de referencia.
    """
    if not data.accepted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Debe aceptar el consentimiento biométrico para continuar"
        )
    await AuthService.accept_biometric_consent(db, student)
    return {"message": "Consentimiento biométrico registrado correctamente"}


@router.post("/upload-reference-photo")
async def upload_reference_photo(
    photo: UploadFile = File(..., description="Foto del DNI o documento de identidad"),
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """
    RF01: Sube la foto de referencia del alumno (desde DNI).
    Genera y almacena el embedding facial para verificaciones futuras.
    Requiere consentimiento biométrico previo.
    """
    if not student.biometric_consent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Debe aceptar el consentimiento biométrico antes de subir la foto"
        )

    # Validar tipo de archivo
    if photo.content_type not in ("image/jpeg", "image/jpg", "image/png"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo se aceptan imágenes JPG o PNG"
        )

    image_bytes = await photo.read()

    # Generar embedding facial
    embedding = FaceService.generate_embedding(image_bytes)
    if embedding is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No se detectó ningún rostro en la imagen. Por favor suba una foto clara del documento."
        )

    # Subir foto a MinIO
    object_name = StorageService.upload_image(
        image_bytes,
        folder=f"reference/{student.id}",
    )

    # Guardar en la base de datos
    student.face_embedding = embedding
    student.reference_photo_url = object_name
    await db.flush()

    return {
        "message": "Foto de referencia registrada correctamente",
        "photo_url": object_name,
        "embedding_generated": True,
    }


@router.get("/me", response_model=StudentOut)
async def get_current_user(student: Student = Depends(get_current_student)):
    """Retorna los datos del alumno autenticado."""
    return student

import io
import uuid
import logging
from datetime import timedelta
from typing import Optional
from minio import Minio
from minio.error import S3Error
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


class StorageService:
    """Servicio para subir y recuperar evidencias desde MinIO (compatible con S3)."""

    _client: Optional[Minio] = None

    @classmethod
    def _get_client(cls) -> Minio:
        if cls._client is None:
            cls._client = Minio(
                endpoint=settings.MINIO_ENDPOINT,
                access_key=settings.MINIO_ACCESS_KEY,
                secret_key=settings.MINIO_SECRET_KEY,
                secure=settings.MINIO_SECURE,
            )
            cls._ensure_bucket()
        return cls._client

    @classmethod
    def _ensure_bucket(cls):
        """Crea el bucket si no existe."""
        try:
            if not cls._client.bucket_exists(settings.MINIO_BUCKET):
                cls._client.make_bucket(settings.MINIO_BUCKET)
                logger.info(f"Bucket '{settings.MINIO_BUCKET}' creado")
        except S3Error as e:
            logger.error(f"Error creando bucket: {e}")

    @classmethod
    def upload_image(
        cls,
        image_bytes: bytes,
        folder: str,
        content_type: str = "image/jpeg",
    ) -> Optional[str]:
        """
        Sube una imagen a MinIO.
        Retorna la object_name (clave) del archivo, o None si falla.
        """
        try:
            client = cls._get_client()
            object_name = f"{folder}/{uuid.uuid4()}.jpg"
            client.put_object(
                bucket_name=settings.MINIO_BUCKET,
                object_name=object_name,
                data=io.BytesIO(image_bytes),
                length=len(image_bytes),
                content_type=content_type,
            )
            logger.info(f"Imagen subida: {object_name}")
            return object_name
        except Exception as e:
            logger.error(f"Error subiendo imagen: {e}")
            return None

    @classmethod
    def get_presigned_url(cls, object_name: str, expiry_hours: int = 2) -> Optional[str]:
        """
        Genera una URL firmada temporal para acceder a la evidencia.
        Nunca se comparte la URL permanente.
        """
        try:
            client = cls._get_client()
            url = client.presigned_get_object(
                bucket_name=settings.MINIO_BUCKET,
                object_name=object_name,
                expires=timedelta(hours=expiry_hours),
            )
            return url
        except Exception as e:
            logger.error(f"Error generando URL firmada: {e}")
            return None

    @classmethod
    def get_image_bytes(cls, object_name: str) -> Optional[bytes]:
        """Descarga una imagen desde MinIO para procesamiento."""
        try:
            client = cls._get_client()
            response = client.get_object(settings.MINIO_BUCKET, object_name)
            return response.read()
        except Exception as e:
            logger.error(f"Error descargando imagen: {e}")
            return None

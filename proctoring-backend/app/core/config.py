from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # App
    APP_NAME: str = "Proctoring API"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    # Base de datos
    DATABASE_URL: str = "postgresql+asyncpg://proctor:proctor123@localhost:5432/proctoring_db"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # JWT
    SECRET_KEY: str = "supersecretkey_change_in_production_32chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # MinIO / S3
    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_ACCESS_KEY: str = "minioadmin"
    MINIO_SECRET_KEY: str = "minioadmin123"
    MINIO_BUCKET: str = "proctoring-evidence"
    MINIO_SECURE: bool = False

    # IA y visión
    FACE_SIMILARITY_THRESHOLD: float = 0.45   # Distancia coseno; menor = más parecido
    YOLO_MODEL_PATH: str = "yolov8n.pt"
    YOLO_CONFIDENCE: float = 0.50

    # Proctoring - Penalizaciones
    PENALTY_HIGH: int = 50       # Celular, segundo rostro
    PENALTY_MEDIUM: int = 15     # Cambio pestaña, rostro ausente
    PENALTY_LOW: int = 5         # Ruido, cambio ventana menor

    # Timing
    HEARTBEAT_TIMEOUT_SECONDS: int = 30      # Sin heartbeat → pausa
    FACE_ABSENCE_THRESHOLD_SECONDS: int = 10 # Rostro ausente → penalización media
    SNAPSHOT_INTERVAL_MIN: int = 30          # Segundos mínimos entre snapshots
    SNAPSHOT_INTERVAL_MAX: int = 90          # Segundos máximos entre snapshots

    class Config:
        env_file = ".env"
        case_sensitive = True


@lru_cache()
def get_settings() -> Settings:
    return Settings()

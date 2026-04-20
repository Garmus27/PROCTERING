import logging
import structlog
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.core.config import get_settings
from app.core.database import create_tables
from app.core.redis_client import get_redis, close_redis
from app.routers import auth_router, session_router, proctoring_router, ws_router, admin_router

settings = get_settings()

# Configurar logging estructurado
structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.stdlib.add_log_level,
        structlog.dev.ConsoleRenderer(),
    ],
    wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
)
logger = structlog.get_logger()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup y shutdown de la aplicación."""
    logger.info("Iniciando Proctoring API...")

    # Crear tablas en la base de datos
    await create_tables()
    logger.info("Tablas de base de datos verificadas")

    # Verificar conexión a Redis
    try:
        redis = await get_redis()
        await redis.ping()
        logger.info("Conexión a Redis establecida")
    except Exception as e:
        logger.error(f"Error conectando a Redis: {e}")

    # Asegurar bucket de MinIO
    try:
        from app.services.storage_service import StorageService
        StorageService._get_client()
        logger.info("Conexión a MinIO establecida")
    except Exception as e:
        logger.warning(f"MinIO no disponible al inicio: {e}")

    logger.info(f"API lista en {settings.API_V1_PREFIX}")
    yield

    # Shutdown
    logger.info("Cerrando Proctoring API...")
    await close_redis()


app = FastAPI(
    title=settings.APP_NAME,
    description="""
## Sistema de Proctoring Estricto

API para supervisión de exámenes con verificación biométrica,
detección de objetos por IA y monitoreo en tiempo real.

### Flujo principal:
1. **Registro** → `/auth/register`
2. **Consentimiento biométrico** → `/auth/biometric-consent`
3. **Subir foto de referencia** → `/auth/upload-reference-photo`
4. **Crear sesión** → `/sessions/create`
5. **Verificar identidad** → `/sessions/{id}/verify-identity`
6. **Conectar WebSocket** → `/ws/session/{id}?token=...`
7. **Enviar snapshots** → `/proctoring/{id}/snapshot/webcam`
8. **Registrar eventos** → `/proctoring/browser-event`
9. **Finalizar** → `/sessions/{id}/finish`
10. **Reporte** → `/sessions/{id}/report`
    """,
    version="1.0.0",
    lifespan=lifespan,
    docs_url=f"{settings.API_V1_PREFIX}/docs",
    redoc_url=f"{settings.API_V1_PREFIX}/redoc",
    openapi_url=f"{settings.API_V1_PREFIX}/openapi.json",
)

# ─── Middleware ───
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],  # Ajustar en producción
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Routers ───
PREFIX = settings.API_V1_PREFIX

app.include_router(auth_router.router, prefix=PREFIX)
app.include_router(session_router.router, prefix=PREFIX)
app.include_router(proctoring_router.router, prefix=PREFIX)
app.include_router(ws_router.router, prefix=PREFIX)
app.include_router(admin_router.router, prefix=PREFIX)


# ─── Health check ───
@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": "1.0.0",
    }


@app.get("/", tags=["Health"])
async def root():
    return {
        "message": "Proctoring API corriendo",
        "docs": f"{settings.API_V1_PREFIX}/docs",
    }

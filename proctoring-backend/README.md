# Sistema de Proctoring - Backend FastAPI

Sistema de supervisión de exámenes con verificación biométrica, detección de objetos por IA y monitoreo en tiempo real.

## Stack

- **FastAPI** + **Python 3.11** — API REST + WebSockets
- **PostgreSQL 16** — Persistencia principal
- **Redis 7** — Estado de sesiones en tiempo real
- **MinIO** — Almacenamiento de evidencias (compatible con S3)
- **DeepFace + Facenet512** — Verificación biométrica facial
- **YOLOv8** — Detección de objetos prohibidos
- **Docker Compose** — Orquestación local

---

## Inicio rápido

### 1. Clonar y configurar entorno

```bash
git clone <repo>
cd proctoring-backend
cp .env.example .env   # Ajustar variables si es necesario
```

### 2. Levantar todos los servicios

```bash
docker compose up --build -d
```

Primera vez demora ~5 minutos por la descarga de modelos de IA.

### 3. Cargar datos de prueba

```bash
docker compose exec api python -m app.utils.seed_db
```

### 4. Acceder a la documentación

- **Swagger UI**: http://localhost/api/v1/docs
- **ReDoc**: http://localhost/api/v1/redoc
- **MinIO Console**: http://localhost:9001 (minioadmin / minioadmin123)

---

## Flujo completo de un examen

```
1. POST /api/v1/auth/register          ← Crear cuenta
2. POST /api/v1/auth/token             ← Obtener JWT
3. POST /api/v1/auth/biometric-consent ← Aceptar términos biométricos
4. POST /api/v1/auth/upload-reference-photo  ← Foto del DNI
5. POST /api/v1/sessions/create        ← Crear sesión (acepta T&C)
6. POST /api/v1/sessions/{id}/verify-identity  ← Foto webcam → verificar
7. WS   /api/v1/ws/session/{id}?token= ← Conectar WebSocket
8. POST /api/v1/proctoring/{id}/snapshot/webcam  ← Enviar fotos periódicas
9. POST /api/v1/proctoring/browser-event  ← Reportar eventos del browser
10. POST /api/v1/sessions/{id}/finish  ← Finalizar examen
11. GET  /api/v1/sessions/{id}/report  ← Reporte de integridad
```

---

## Variables de entorno (.env)

| Variable | Descripción | Default |
|----------|-------------|---------|
| `DATABASE_URL` | Conexión PostgreSQL async | `postgresql+asyncpg://...` |
| `REDIS_URL` | Conexión Redis | `redis://redis:6379/0` |
| `SECRET_KEY` | Clave para JWT (cambiar en producción) | `supersecretkey...` |
| `FACE_SIMILARITY_THRESHOLD` | Umbral de distancia coseno (0-1) | `0.45` |
| `HEARTBEAT_TIMEOUT_SECONDS` | Segundos sin heartbeat → pausa sesión | `30` |
| `PENALTY_HIGH` | Puntos deducidos por infracción alta | `50` |
| `PENALTY_MEDIUM` | Puntos deducidos por infracción media | `15` |
| `PENALTY_LOW` | Puntos deducidos por infracción baja | `5` |

---

## Protocolo WebSocket

### Mensajes del cliente al servidor
```json
{ "type": "heartbeat", "timestamp": "2024-01-15T10:30:00Z" }
{ "type": "ping" }
```

### Mensajes del servidor al cliente
```json
{ "type": "pong", "data": { "score": 85, "timestamp": "..." } }
{ "type": "score_update", "data": { "score": 70, "event": "tab_change", "blocked": false } }
{ "type": "session_paused", "data": { "reason": "Pérdida de conexión detectada" } }
{ "type": "session_blocked", "data": { "reason": "Celular detectado", "score": 0 } }
{ "type": "snapshot_request", "data": { "types": ["webcam", "screen"] } }
```

---

## Lógica de penalización

| Severidad | Puntos | Eventos |
|-----------|--------|---------|
| Alta (-50) | Bloqueo inmediato | Celular, segundo rostro, pantalla compartida desactivada |
| Media (-15) | Advertencia | Cambio de pestaña, rostro ausente, teclas prohibidas, heartbeat perdido |
| Baja (-5) | Registro | Resize de ventana, cambios menores |
| Info (0) | Solo registro | Snapshots normales, reconexión |

Score inicial: **100 puntos**. Al llegar a 0 → sesión bloqueada.

---

## Estructura del proyecto

```
proctoring-backend/
├── app/
│   ├── main.py                    # Punto de entrada FastAPI
│   ├── core/
│   │   ├── config.py              # Settings con pydantic-settings
│   │   ├── database.py            # Engine async SQLAlchemy
│   │   ├── security.py            # JWT + OAuth2
│   │   └── redis_client.py        # Estado de sesiones en Redis
│   ├── models/
│   │   ├── student.py             # Student + Exam
│   │   └── session.py             # ExamSession + ProctoringLog
│   ├── schemas/
│   │   └── schemas.py             # Pydantic request/response models
│   ├── services/
│   │   ├── auth_service.py        # Registro, login, biometría
│   │   ├── face_service.py        # DeepFace: embeddings + verificación
│   │   ├── ai_service.py          # YOLOv8: detección de objetos
│   │   ├── storage_service.py     # MinIO: subida de evidencias
│   │   └── score_service.py       # Penalizaciones + reporte final
│   ├── routers/
│   │   ├── auth_router.py         # /auth/*
│   │   ├── session_router.py      # /sessions/*
│   │   ├── proctoring_router.py   # /proctoring/*
│   │   └── ws_router.py           # WebSocket /ws/session/{id}
│   └── utils/
│       └── seed_db.py             # Datos de prueba
├── tests/
│   └── test_face_service.py
├── docker-compose.yml
├── Dockerfile
├── nginx.conf
└── requirements.txt
```

---

## Correr tests

```bash
docker compose exec api pytest tests/ -v
```

---

## Notas de producción

- Cambiar `SECRET_KEY` por un valor aleatorio de 32+ caracteres
- Configurar CORS en `app/main.py` con el dominio real del frontend
- Usar certificado SSL (Let's Encrypt) en el nginx para HTTPS/WSS
- Ajustar `FACE_SIMILARITY_THRESHOLD` según tasa de falsos positivos aceptable
- Para escalar horizontalmente: usar un Redis compartido entre instancias de API

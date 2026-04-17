import json
import asyncio
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.core.redis_client import SessionStateManager
from app.core.security import decode_token
from app.models.session import ExamSession, SessionStatus
from app.services.score_service import ScoreService
from app.core.config import get_settings

router = APIRouter(prefix="/ws", tags=["WebSocket"])
logger = logging.getLogger(__name__)
settings = get_settings()


class ConnectionManager:
    """Gestiona las conexiones WebSocket activas."""

    def __init__(self):
        # session_id → WebSocket
        self.active_connections: dict[int, WebSocket] = {}

    async def connect(self, session_id: int, websocket: WebSocket):
        await websocket.accept()
        self.active_connections[session_id] = websocket
        logger.info(f"WS conectado: sesión {session_id}")

    def disconnect(self, session_id: int):
        self.active_connections.pop(session_id, None)
        logger.info(f"WS desconectado: sesión {session_id}")

    async def send(self, session_id: int, message: dict):
        ws = self.active_connections.get(session_id)
        if ws:
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                self.disconnect(session_id)

    async def broadcast_to_session(self, session_id: int, message: dict):
        await self.send(session_id, message)


manager = ConnectionManager()


@router.websocket("/session/{session_id}")
async def session_websocket(
    websocket: WebSocket,
    session_id: int,
    token: str = Query(..., description="JWT Bearer token"),
):
    """
    RF05: WebSocket de conexión persistente para monitoreo en tiempo real.

    Protocolo de mensajes:
      Cliente → Servidor:
        { "type": "heartbeat", "timestamp": "ISO8601" }
        { "type": "ping" }

      Servidor → Cliente:
        { "type": "pong" }
        { "type": "score_update", "data": { "score": int, "event": str } }
        { "type": "session_paused", "data": { "reason": str } }
        { "type": "session_blocked", "data": { "reason": str, "score": int } }
        { "type": "snapshot_request", "data": { "types": ["webcam", "screen"] } }
        { "type": "error", "data": { "message": str } }
    """
    # Autenticar via token en query param
    try:
        payload = decode_token(token)
        student_id = int(payload.get("sub"))
    except Exception:
        await websocket.close(code=4001, reason="Token inválido")
        return

    # Verificar que la sesión pertenece al alumno y está activa
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(ExamSession).where(
                ExamSession.id == session_id,
                ExamSession.student_id == student_id,
            )
        )
        session = result.scalar_one_or_none()
        if not session:
            await websocket.close(code=4004, reason="Sesión no encontrada")
            return
        if session.status not in (SessionStatus.ACTIVE, SessionStatus.PAUSED):
            await websocket.close(code=4003, reason=f"Sesión en estado: {session.status}")
            return

    await manager.connect(session_id, websocket)

    # Reactivar sesión si estaba pausada
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(ExamSession).where(ExamSession.id == session_id))
        session = result.scalar_one_or_none()
        if session and session.status == SessionStatus.PAUSED:
            session.status = SessionStatus.ACTIVE
            await db.commit()
            await manager.send(session_id, {
                "type": "session_resumed",
                "data": {"message": "Conexión restablecida. El examen continúa."}
            })

    # Tarea de monitoreo de heartbeat (detecta desconexiones silenciosas)
    heartbeat_task = asyncio.create_task(
        _monitor_heartbeat(session_id, student_id)
    )

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                message = json.loads(raw)
            except json.JSONDecodeError:
                await manager.send(session_id, {"type": "error", "data": {"message": "JSON inválido"}})
                continue

            msg_type = message.get("type")

            if msg_type == "heartbeat":
                # RF05: Actualizar timestamp de heartbeat en Redis
                ts = message.get("timestamp", datetime.now(timezone.utc).isoformat())
                await SessionStateManager.update_heartbeat(session_id, ts)
                score = await SessionStateManager.get_confidence_score(session_id)
                await manager.send(session_id, {
                    "type": "pong",
                    "data": {"score": score, "timestamp": ts},
                })

            elif msg_type == "ping":
                await manager.send(session_id, {"type": "pong", "data": {}})

            else:
                await manager.send(session_id, {
                    "type": "error",
                    "data": {"message": f"Tipo de mensaje desconocido: {msg_type}"}
                })

    except WebSocketDisconnect:
        logger.warning(f"WS desconectado inesperadamente: sesión {session_id}")
    except Exception as e:
        logger.error(f"Error en WS sesión {session_id}: {e}")
    finally:
        heartbeat_task.cancel()
        manager.disconnect(session_id)
        await _handle_disconnect(session_id)


async def _monitor_heartbeat(session_id: int, student_id: int):
    """
    RF05: Monitorea que el heartbeat llegue dentro del tiempo esperado.
    Si no llega en HEARTBEAT_TIMEOUT_SECONDS → pausa la sesión.
    """
    timeout = settings.HEARTBEAT_TIMEOUT_SECONDS

    while True:
        await asyncio.sleep(timeout)

        state = await SessionStateManager.get_session_state(session_id)
        if not state:
            break

        last_hb_str = state.get("last_heartbeat")
        if last_hb_str:
            try:
                last_hb = datetime.fromisoformat(last_hb_str)
                elapsed = (datetime.now(timezone.utc) - last_hb).total_seconds()
                if elapsed > timeout:
                    logger.warning(
                        f"Sesión {session_id}: sin heartbeat por {elapsed:.0f}s"
                    )
                    await _pause_session_for_timeout(session_id)
            except Exception:
                pass


async def _pause_session_for_timeout(session_id: int):
    """Pausa la sesión por pérdida de heartbeat y registra el evento."""
    async with AsyncSessionLocal() as db:
        from app.models.session import EventType, Severity
        try:
            result = await db.execute(select(ExamSession).where(ExamSession.id == session_id))
            session = result.scalar_one_or_none()
            if session and session.status == SessionStatus.ACTIVE:
                session.status = SessionStatus.PAUSED
                await ScoreService.register_event(
                    db=db,
                    session_id=session_id,
                    event_type=EventType.HEARTBEAT_LOST,
                    severity=Severity.MEDIUM,
                    description=f"Sin heartbeat por más de {settings.HEARTBEAT_TIMEOUT_SECONDS}s",
                )
                await db.commit()
                await manager.send(session_id, {
                    "type": "session_paused",
                    "data": {"reason": "Pérdida de conexión detectada"}
                })
        except Exception as e:
            logger.error(f"Error pausando sesión {session_id}: {e}")


async def _handle_disconnect(session_id: int):
    """Maneja la desconexión del WebSocket."""
    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(ExamSession).where(ExamSession.id == session_id))
            session = result.scalar_one_or_none()
            if session and session.status == SessionStatus.ACTIVE:
                session.status = SessionStatus.PAUSED
                await db.commit()
        except Exception as e:
            logger.error(f"Error en handle_disconnect: {e}")


async def notify_score_update(session_id: int, event_type: str, new_score: int):
    """
    Función utilitaria para enviar actualizaciones de score
    desde otros servicios hacia el cliente WebSocket.
    """
    await manager.send(session_id, {
        "type": "score_update",
        "data": {
            "score": new_score,
            "event": event_type,
            "blocked": new_score <= 0,
        }
    })

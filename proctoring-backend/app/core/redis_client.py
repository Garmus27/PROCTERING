import json
from typing import Optional, Any
import redis.asyncio as aioredis
from app.core.config import get_settings

settings = get_settings()

_redis_client: Optional[aioredis.Redis] = None


async def get_redis() -> aioredis.Redis:
    global _redis_client
    if _redis_client is None:
        _redis_client = await aioredis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
        )
    return _redis_client


async def close_redis():
    global _redis_client
    if _redis_client:
        await _redis_client.close()
        _redis_client = None


class SessionStateManager:
    """
    Maneja el estado en tiempo real de las sesiones de examen en Redis.
    Clave: session:{session_id}  →  hash con campos de estado
    """

    PREFIX = "session"
    TTL = 60 * 60 * 4  # 4 horas máximo por sesión

    @staticmethod
    def _key(session_id: int) -> str:
        return f"{SessionStateManager.PREFIX}:{session_id}"

    @classmethod
    async def set_session_state(cls, session_id: int, state: dict):
        r = await get_redis()
        key = cls._key(session_id)
        await r.hset(key, mapping={k: json.dumps(v) for k, v in state.items()})
        await r.expire(key, cls.TTL)

    @classmethod
    async def get_session_state(cls, session_id: int) -> Optional[dict]:
        r = await get_redis()
        data = await r.hgetall(cls._key(session_id))
        if not data:
            return None
        return {k: json.loads(v) for k, v in data.items()}

    @classmethod
    async def update_field(cls, session_id: int, field: str, value: Any):
        r = await get_redis()
        await r.hset(cls._key(session_id), field, json.dumps(value))

    @classmethod
    async def update_heartbeat(cls, session_id: int, timestamp: str):
        await cls.update_field(session_id, "last_heartbeat", timestamp)
        await cls.update_field(session_id, "status", "active")

    @classmethod
    async def get_confidence_score(cls, session_id: int) -> int:
        state = await cls.get_session_state(session_id)
        if state and "confidence_score" in state:
            return int(state["confidence_score"])
        return 100

    @classmethod
    async def deduct_score(cls, session_id: int, points: int) -> int:
        """Resta puntos del score y retorna el nuevo valor."""
        r = await get_redis()
        key = cls._key(session_id)
        current = await cls.get_confidence_score(session_id)
        new_score = max(0, current - points)
        await r.hset(key, "confidence_score", json.dumps(new_score))
        return new_score

    @classmethod
    async def delete_session(cls, session_id: int):
        r = await get_redis()
        await r.delete(cls._key(session_id))

from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel, EmailStr, field_validator
from app.models.session import SessionStatus, EventType, Severity


# ─────────────────────── AUTH ───────────────────────

class StudentRegister(BaseModel):
    email: EmailStr
    full_name: str
    password: str

    @field_validator("password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("La contraseña debe tener al menos 8 caracteres")
        return v


class StudentLogin(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class StudentOut(BaseModel):
    id: int
    email: str
    full_name: str
    biometric_consent: bool
    is_admin: bool = False
    reference_photo_url: Optional[str] = None

    model_config = {"from_attributes": True}


# ─────────────────────── BIOMETRÍA ───────────────────────

class BiometricConsentRequest(BaseModel):
    accepted: bool


class IdentityVerificationResponse(BaseModel):
    verified: bool
    similarity_score: float
    message: str
    session_id: Optional[int] = None


# ─────────────────────── SESIONES ───────────────────────

class SessionCreate(BaseModel):
    exam_id: int
    browser_metadata: Optional[dict] = None
    terms_accepted: bool

    @field_validator("terms_accepted")
    @classmethod
    def must_accept_terms(cls, v):
        if not v:
            raise ValueError("Debe aceptar los términos y condiciones para continuar")
        return v


class SessionOut(BaseModel):
    id: int
    student_id: int
    exam_id: int
    status: SessionStatus
    confidence_score: int
    identity_verified: bool
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None

    model_config = {"from_attributes": True}


class SessionReportOut(BaseModel):
    session_id: int
    student_name: str
    exam_title: str
    confidence_score: int
    status: SessionStatus
    start_time: Optional[datetime]
    end_time: Optional[datetime]
    total_incidents: int
    high_severity_count: int
    medium_severity_count: int
    low_severity_count: int
    logs: list["ProctoringLogOut"]

    model_config = {"from_attributes": True}


# ─────────────────────── PROCTORING ───────────────────────

class BrowserEventRequest(BaseModel):
    session_id: int
    event_type: EventType
    metadata: Optional[dict] = None
    timestamp: Optional[datetime] = None


class SnapshotResponse(BaseModel):
    snapshot_id: int
    session_id: int
    analysis_queued: bool
    message: str


class ProctoringLogOut(BaseModel):
    id: int
    event_type: EventType
    severity: Severity
    evidence_url: Optional[str] = None
    ai_metadata: Optional[dict] = None
    points_deducted: int
    score_after: Optional[int] = None
    description: Optional[str] = None
    occurred_at: datetime

    model_config = {"from_attributes": True}


# ─────────────────────── ADMIN ───────────────────────

class ExamOut(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    duration_minutes: int
    available_from: Optional[datetime] = None
    available_until: Optional[datetime] = None
    rigor_level: str
    require_face_detection: bool
    require_screen_share: bool
    block_on_phone_detection: bool
    block_on_second_face: bool
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class ExamCreate(BaseModel):
    title: str
    description: Optional[str] = None
    duration_minutes: int = 60
    available_from: Optional[datetime] = None
    available_until: Optional[datetime] = None
    rigor_level: str = "high"
    require_face_detection: bool = True
    require_screen_share: bool = True
    block_on_phone_detection: bool = True
    block_on_second_face: bool = True


class ExamUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    duration_minutes: Optional[int] = None
    available_from: Optional[datetime] = None
    available_until: Optional[datetime] = None
    rigor_level: Optional[str] = None
    require_face_detection: Optional[bool] = None
    require_screen_share: Optional[bool] = None
    block_on_phone_detection: Optional[bool] = None
    block_on_second_face: Optional[bool] = None
    is_active: Optional[bool] = None


class SessionListItem(BaseModel):
    """Item liviano para listado paginado de sesiones (vista admin)."""
    id: int
    student_id: int
    student_name: str
    student_email: str
    exam_id: int
    exam_title: str
    status: SessionStatus
    confidence_score: int
    identity_verified: bool
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class PaginatedSessions(BaseModel):
    items: list[SessionListItem]
    total: int
    page: int
    page_size: int
    pages: int


# ─────────────────────── WEBSOCKET ───────────────────────

class HeartbeatMessage(BaseModel):
    type: str = "heartbeat"
    session_id: int
    timestamp: str


class WSServerMessage(BaseModel):
    type: str
    data: Any

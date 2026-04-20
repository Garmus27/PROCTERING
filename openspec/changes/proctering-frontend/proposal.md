# Proposal: Frontend PROCTERING — React SPA (Alumno + Admin)

## Intent

El backend de PROCTERING está 100% implementado pero no tiene interfaz de usuario. Sin un cliente que integre la cámara, el screen share, el WebSocket de monitoreo y el sistema de scoring en tiempo real, el sistema no puede usarse en un examen real. Este cambio construye la SPA React que hace operable todo el backend ya desarrollado, cubriendo el flujo completo del alumno (HU-001 a HU-003) y el panel del administrador/tutor (HU-004 a HU-006) definidos en `proctoring_requisitos.md`.

Adicionalmente, el backend actual tiene **4 brechas** que bloquean el panel admin — estas extensiones van en el mismo cambio porque sin ellas el frontend admin queda sin APIs que consumir.

---

## Scope

### In Scope

#### Frontend (nuevo proyecto `proctoring-frontend/`)
- Flujo completo de registro y enrolamiento biométrico del alumno
- Captura de foto de referencia (DNI/webcam) y subida al backend
- Listado y selección de exámenes disponibles
- Verificación de identidad inicial (webcam vs. embedding de referencia)
- Sesión de examen activa con:
  - Conexión WebSocket persistente con reconexión automática (backoff)
  - Heartbeat cada 15 segundos
  - Captura periódica de snapshots de webcam (30-90s aleatorio)
  - Captura periódica de screenshot de pantalla (60-90s aleatorio)
  - Registro de eventos de navegador (tab change, paste, resize, fullscreen)
  - Indicador visual de score de confianza en tiempo real
  - Indicador de estado de cámara y screen share (HU-003)
  - Modal de bloqueo cuando score = 0 o llega `session_blocked`
- Reporte final de integridad por sesión
- Panel Admin/Tutor:
  - Dashboard de sesiones ordenadas por score (priorizar revisión)
  - Timeline de evidencia con thumbnails y acceso a imágenes (presigned URL)
  - CRUD de exámenes con configuración de rigor

#### Extensiones al backend (`proctoring-backend/`)
- **BE-EXT-1**: Campo `is_admin` en modelo `Student` + `StudentOut` schema + seed actualizado
- **BE-EXT-2**: Router `/admin/sessions` con paginación y filtros (status, min/max score)
- **BE-EXT-3**: Endpoint `/admin/sessions/{id}/evidence` con presigned URLs de MinIO
- **BE-EXT-4**: CRUD `/admin/exams` + `GET /exams` público para alumnos

### Out of Scope

- Captura y almacenamiento de audio continuo (RF1 audio) — requiere backend para recibir audio streams
- Video recording continuo — solo snapshots en esta fase
- OCR del DNI para extracción de datos (RF6 completo) — necesita integración con Tesseract o API externa
- Detección de aplicaciones activas del OS (RF7) — imposible en browser puro, requiere Electron
- Cifrado AES-256 en reposo de evidencias (RF4) — requiere cambios en capa MinIO
- Anti-spoofing avanzado: detección de cámaras virtuales (OBS), VM detection (RNF3)
- Sistema de notificaciones por email al finalizar sesión
- Exportación de reportes en PDF/CSV desde el frontend

---

## Approach

**Frontend**: SPA React 18 + Vite + TypeScript con Screaming Architecture (feature-based). Las features son `auth`, `exam`, `proctoring` y `admin`. Estado global con Zustand (token JWT en memoria y estado de sesión activa), server state con TanStack React Query (cache + invalidación automática), forms con React Hook Form + Zod. Captura de medios con `getUserMedia` y `getDisplayMedia` nativos. Styling con Tailwind CSS + shadcn/ui.

**WebSocket**: hook personalizado `useWebSocket` con reconexión exponential backoff. Maneja todos los tipos de mensaje del servidor (`score_update`, `session_blocked`, `session_paused`, `snapshot_request`, `pong`).

**Seguridad JWT**: token guardado exclusivamente en Zustand (memoria), nunca en `localStorage` ni `sessionStorage`. Interceptor Axios para inyección automática del header + redirect a login en 401.

**Backend extensions**: se agregan como nuevos módulos sin modificar los existentes. El admin router usa una dependency `get_current_admin` separada que valida `student.is_admin`.

---

## Affected Areas

| Área | Impacto | Descripción |
|------|---------|-------------|
| `proctoring-frontend/` (nuevo) | Nuevo | SPA completa React + Vite |
| `proctoring-backend/app/models/student.py` | Modificado | Agregar campo `is_admin` |
| `proctoring-backend/app/schemas/schemas.py` | Modificado | Agregar `is_admin` a `StudentOut` |
| `proctoring-backend/app/routers/admin_router.py` | Nuevo | Endpoints admin: sessions + evidence + exams CRUD |
| `proctoring-backend/app/main.py` | Modificado | Registrar `admin_router` |
| `proctoring-backend/app/utils/seed_db.py` | Modificado | Crear usuario admin con `is_admin=True` |

---

## Risks

| Riesgo | Probabilidad | Mitigación |
|--------|-------------|------------|
| `getDisplayMedia()` requiere gesto del usuario (no se puede llamar programáticamente) | Alta | Mostrar modal explicativo antes del primer call; guardar el stream para reusar durante toda la sesión |
| DeepFace tarda 3-5s en `verify-identity` (carga del modelo) | Alta | Spinner con mensaje "Verificando identidad..." durante la espera |
| Token JWT expira durante examen largo (60 min de default) | Media | Interceptor 401 guarda el `sessionId` y redirige a `/login?returnTo=/exam/{id}` |
| CORS para WebSocket en desarrollo | Media | Proxy en `vite.config.ts` que apunta a `localhost:8000` |
| Admin role no existe en DB actual | Alta | BE-EXT-1 es prerequisito de toda la Fase 4; sin ella el `AdminRoute` bloquea todo el panel |
| Alumnos con sesión activa al reiniciar el backend pierden estado Redis | Baja | El WS detecta desconexión → pausa sesión → al reconectar se reactiva |

---

## Rollback Plan

1. **Frontend**: el proyecto es independiente — si falla, simplemente no se sirve. El backend sigue funcionando. No hay riesgo de regresión en el backend.
2. **BE-EXT-1** (campo `is_admin`): columna con valor default `False`. Si se revierte, hacer `ALTER TABLE students DROP COLUMN is_admin`. Los datos existentes no se pierden.
3. **BE-EXT-2/3/4** (admin router): módulo separado. Revertir = eliminar `admin_router.py` y quitar la línea `app.include_router(admin_router.router, ...)` en `main.py`.
4. Antes de aplicar cualquier cambio de DB, ejecutar `pytest tests/ -v` para tener baseline de tests pasando.

---

## Dependencies

| Dependencia | Estado | Notas |
|-------------|--------|-------|
| Backend corriendo localmente | Disponible | `docker compose up -d` |
| Node.js 20+ | Requerido | Para crear el proyecto Vite |
| Python 3.11 + dependencias backend | Disponible | Ya en Docker |
| `GET /exams` endpoint | Faltante | Necesita BE-EXT-4 |
| `is_admin` en Student | Faltante | Necesita BE-EXT-1 |
| Admin endpoints | Faltante | Necesita BE-EXT-2/3/4 |

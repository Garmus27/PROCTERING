# Design: Frontend PROCTERING — React SPA (Alumno + Admin)

## Technical Approach

SPA React 18 + Vite + TypeScript organizada con Screaming Architecture (feature-based). Cada dominio funcional (`auth`, `exam`, `proctoring`, `admin`) es autosuficiente con sus propias páginas, componentes y hooks. El estado se divide en dos capas: server state gestionado con TanStack React Query (cache, invalidación, loading states) y estado global de UI/sesión con Zustand. La comunicación con el backend es 100% a través de una instancia Axios centralizada con interceptors JWT. El canal WebSocket tiene su propio hook con reconexión por backoff exponencial.

---

## Architecture Decisions

### Decision: Screaming Architecture (feature-based) sobre layers-based

**Choice**: Carpetas por feature (`features/auth/`, `features/proctoring/`, etc.)
**Alternatives considered**: Layers-based (`components/`, `pages/`, `hooks/`, `services/`)
**Rationale**: Los dominios del sistema (auth, proctoring, admin) son altamente cohesivos internamente y con bajo acoplamiento entre sí. La estructura por layers mezcla auth y proctoring en el mismo directorio, dificultando razonar sobre cada feature de forma aislada. Con screaming architecture, toda la lógica de proctoring está en `features/proctoring/` y se puede entender, testear y modificar sin tocar los otros dominios.

---

### Decision: Zustand para estado global + React Query para server state

**Choice**: Zustand (UI/session state) + TanStack React Query (server state)
**Alternatives considered**: Redux Toolkit (todo en uno), Context API, solo React Query
**Rationale**: Redux agrega boilerplate innecesario para este tamaño de aplicación. Context API con state complejo causa re-renders en cascada. React Query resuelve perfectamente el problema del server state (cache, stale-while-revalidate, invalidación). Zustand cubre lo que React Query no puede: estado efímero del examen activo (sessionId, score en tiempo real, status WS) que no es fetched data sino estado mutable local.

---

### Decision: JWT en memoria (Zustand), NO en localStorage

**Choice**: Almacenar el access token en el store de Zustand
**Alternatives considered**: localStorage, sessionStorage, HttpOnly cookies
**Rationale**: localStorage y sessionStorage son accesibles por JavaScript → vulnerables a XSS. HttpOnly cookies son la opción más segura pero requieren cambios en el backend (CORS + SameSite + Secure) que están fuera de scope. El token en memoria es la segunda opción más segura: no persiste entre recargas de página (el alumno vuelve a hacer login), pero para una sesión de examen esto es aceptable y el riesgo de XSS queda eliminado.

---

### Decision: Hook `useWebSocket` propio sobre librerías (socket.io-client, reconnecting-websocket)

**Choice**: Hook personalizado con WebSocket nativo del browser
**Alternatives considered**: `reconnecting-websocket`, `@stomp/stompjs`, `socket.io-client`
**Rationale**: El backend usa WebSockets nativo (FastAPI, no socket.io). Las librerías intermedias agregan peso al bundle y no son necesarias dado el protocolo simple del servidor. El hook propio da control total sobre la lógica de reconexión con backoff, manejo de mensajes tipados, y limpieza en el cleanup del efecto.

---

### Decision: `getUserMedia` + `getDisplayMedia` nativos, sin librerías

**Choice**: APIs nativas del browser
**Alternatives considered**: `recordrtc`, `webrtc-adapter`
**Rationale**: Solo necesitamos captura de frames individuales (snapshots), no grabación continua. Las APIs nativas son suficientes y no agregan dependencias. `canvas.drawImage(videoElement)` captura un frame como JPEG con compresión configurable.

---

### Decision: Tailwind CSS + shadcn/ui para styling

**Choice**: Tailwind CSS + shadcn/ui (copia los componentes al proyecto)
**Alternatives considered**: MUI, Chakra UI, Radix UI puro
**Rationale**: MUI y Chakra agregan overhead visual y tienen tendencia al "default look". shadcn/ui genera componentes en el propio código (no una dependencia npm) — no hay runtime de componentes, el bundle queda lean, y los componentes son totalmente personalizables. Tailwind elimina el CSS en cascada y hace que el styling sea predecible en features independientes.

---

## Estructura de Archivos

```
proctoring-frontend/
├── index.html
├── vite.config.ts               ← Proxy a localhost:8000, alias @/
├── tailwind.config.ts
├── tsconfig.json
├── package.json
│
└── src/
    ├── main.tsx                 ← ReactDOM.createRoot, QueryClientProvider, RouterProvider
    ├── App.tsx                  ← Wrappea providers: QueryClient, Router
    │
    ├── routes/
    │   ├── AppRouter.tsx        ← createBrowserRouter con todas las rutas
    │   ├── ProtectedRoute.tsx   ← Redirect /login si !token
    │   └── AdminRoute.tsx       ← Redirect /exams si !student.is_admin
    │
    ├── features/
    │   │
    │   ├── auth/
    │   │   ├── pages/
    │   │   │   ├── LoginPage.tsx
    │   │   │   ├── RegisterPage.tsx
    │   │   │   ├── BiometricConsentPage.tsx
    │   │   │   └── UploadReferencePhotoPage.tsx
    │   │   └── hooks/
    │   │       └── useAuth.ts   ← register(), login(), logout(), me()
    │   │
    │   ├── exam/
    │   │   ├── pages/
    │   │   │   ├── ExamListPage.tsx
    │   │   │   ├── PreExamSetupPage.tsx  ← create session + verify identity
    │   │   │   └── PostExamReportPage.tsx
    │   │   └── hooks/
    │   │       ├── useExams.ts          ← GET /exams (React Query)
    │   │       └── useSession.ts        ← createSession(), verifyIdentity(), finishSession(), getReport()
    │   │
    │   ├── proctoring/
    │   │   ├── pages/
    │   │   │   └── ActiveExamPage.tsx   ← orquesta todos los hooks de monitoreo
    │   │   ├── components/
    │   │   │   ├── ScoreIndicator.tsx   ← badge con color según score
    │   │   │   ├── CameraFeed.tsx       ← preview miniatura de webcam en vivo
    │   │   │   ├── ScreenShareBadge.tsx ← estado del screen share
    │   │   │   ├── BlockedModal.tsx     ← modal fullscreen de bloqueo
    │   │   │   └── PausedAlert.tsx      ← aviso de sesión pausada
    │   │   └── hooks/
    │   │       ├── useWebSocket.ts      ← WS + backoff + dispatch de mensajes
    │   │       ├── useHeartbeat.ts      ← envía heartbeat cada 15s por WS
    │   │       ├── useBrowserEvents.ts  ← listeners de tab/paste/resize/fullscreen
    │   │       ├── useWebcamSnapshots.ts← captura + POST snapshot/webcam periódico
    │   │       └── useScreenShare.ts    ← getDisplayMedia + POST snapshot/screen
    │   │
    │   └── admin/
    │       ├── pages/
    │       │   ├── AdminDashboardPage.tsx
    │       │   ├── SessionDetailPage.tsx    ← timeline de eventos + evidencia
    │       │   └── ExamManagementPage.tsx   ← CRUD exámenes
    │       ├── components/
    │       │   ├── SessionsTable.tsx
    │       │   ├── RiskBadge.tsx
    │       │   ├── EvidenceTimeline.tsx
    │       │   └── ExamForm.tsx
    │       └── hooks/
    │           ├── useAdminSessions.ts  ← GET /admin/sessions con filtros
    │           └── useEvidence.ts       ← GET /admin/sessions/{id}/evidence
    │
    └── shared/
        ├── api/
        │   ├── client.ts          ← axios instance (baseURL + interceptors)
        │   ├── auth.api.ts        ← register, login, consent, uploadPhoto, me
        │   ├── session.api.ts     ← createSession, verifyIdentity, finish, report
        │   ├── proctoring.api.ts  ← browserEvent, snapshotWebcam, snapshotScreen, score
        │   └── admin.api.ts       ← adminSessions, evidence, examsCRUD
        ├── stores/
        │   ├── auth.store.ts      ← { token, student, setAuth, logout }
        │   └── exam.store.ts      ← { sessionId, score, wsStatus, examStatus }
        ├── hooks/
        │   └── useCamera.ts       ← getUserMedia, captureFrame(): Promise<Blob>
        └── components/
            ├── Spinner.tsx
            ├── ErrorMessage.tsx
            └── PhotoCapture.tsx   ← video preview + captura de frame
```

---

## Data Flow

### Flujo de Autenticación

```
LoginPage
  │─── form submit ──→ auth.api.login(email, pass)
  │                      └──→ POST /auth/token (form-data)
  │                              └──→ { access_token, ... }
  │─── setAuth(token, student) → auth.store (Zustand)
  │
  └──→ redirect /exams

axios client (interceptor request)
  └── lee auth.store.token → agrega header Authorization: Bearer {token}

axios client (interceptor response)
  └── si 401 → auth.store.logout() → navigate('/login')
```

### Flujo de Verificación de Identidad

```
PreExamSetupPage
  │─── POST /sessions/create → { id: sessionId }
  │─── useCamera.captureFrame() → JPEG Blob
  │─── POST /sessions/{id}/verify-identity (multipart)
  │       └──→ { verified: bool, similarity_score, message }
  │
  ├── verified=true → exam.store.setSession(sessionId)
  │                → navigate('/exam/{sessionId}/active')
  │
  └── verified=false → mostrar mensaje → permitir reintento
```

### Flujo de Sesión Activa (WebSocket + Monitoreo)

```
ActiveExamPage (monta hooks)
  │
  ├── useWebSocket(sessionId, token)
  │     └── WS /api/v1/ws/session/{id}?token={jwt}
  │           │ recibe score_update   → exam.store.setScore(N)
  │           │ recibe session_blocked → BlockedModal.show()
  │           │ recibe session_paused  → PausedAlert.show()
  │           └── recibe snapshot_request → dispara captura inmediata
  │
  ├── useHeartbeat(sessionId)
  │     └── cada 15s: WS.send({ type:"heartbeat", timestamp })
  │
  ├── useBrowserEvents(sessionId)
  │     └── addEventListener(visibilitychange/blur/copy/paste/resize)
  │           └── POST /proctoring/browser-event
  │
  ├── useWebcamSnapshots(sessionId)
  │     └── cada 30-90s random:
  │           useCamera.captureFrame()
  │           └── POST /proctoring/{id}/snapshot/webcam
  │
  └── useScreenShare(sessionId)
        └── getDisplayMedia() al inicio
              └── cada 60-90s random:
                    captura frame del stream
                    └── POST /proctoring/{id}/snapshot/screen

ScoreIndicator ←── lee exam.store.score (reactivo)
CameraFeed     ←── recibe stream del useCamera
ScreenShareBadge ← recibe estado de useScreenShare
```

### Flujo Admin — Evidencia

```
SessionDetailPage
  │─── GET /admin/sessions/{id}/evidence
  │       └──→ [{ ...log, presigned_url: "https://minio/..." }]
  │
  └── EvidenceTimeline
        └── click thumbnail → window.open(presigned_url, '_blank')
```

---

## API Contracts (Frontend → Backend)

### Auth

| Método | Endpoint | Payload | Respuesta |
|--------|----------|---------|-----------|
| POST | `/auth/register` | `{ email, full_name, password }` JSON | `StudentOut` |
| POST | `/auth/token` | `username=&password=` form-data | `{ access_token, token_type, expires_in }` |
| POST | `/auth/biometric-consent` | `{ accepted: true }` JSON | `{ message }` |
| POST | `/auth/upload-reference-photo` | FormData con `photo` (JPEG/PNG) | `{ message, photo_url, embedding_generated }` |
| GET | `/auth/me` | — | `StudentOut` (con `is_admin`) |

### Sessions

| Método | Endpoint | Payload | Respuesta |
|--------|----------|---------|-----------|
| POST | `/sessions/create` | `{ exam_id, terms_accepted: true, browser_metadata? }` | `SessionOut` |
| POST | `/sessions/{id}/verify-identity` | FormData con `webcam_photo` | `IdentityVerificationResponse` |
| POST | `/sessions/{id}/finish` | — | `{ message, final_score, status }` |
| GET | `/sessions/{id}/report` | — | `SessionReportOut` |

### Proctoring

| Método | Endpoint | Payload | Respuesta |
|--------|----------|---------|-----------|
| POST | `/proctoring/{id}/snapshot/webcam` | FormData con `photo` | `SnapshotResponse` |
| POST | `/proctoring/{id}/snapshot/screen` | FormData con `screenshot` | `SnapshotResponse` |
| POST | `/proctoring/browser-event` | `{ session_id, event_type, metadata?, timestamp? }` | `{ event_registered, points_deducted, current_score, session_blocked }` |
| GET | `/proctoring/{id}/score` | — | `{ session_id, confidence_score }` |
| WS | `/api/v1/ws/session/{id}?token=` | — | stream bidireccional |

### Admin (requiere is_admin=True)

| Método | Endpoint | Payload | Respuesta |
|--------|----------|---------|-----------|
| GET | `/admin/sessions` | `?status=&min_score=&max_score=&page=` | lista paginada |
| GET | `/admin/sessions/{id}/evidence` | — | logs con `presigned_url` |
| GET | `/exams` | — | lista de exámenes activos |
| POST | `/admin/exams` | `ExamCreate` | `ExamOut` |
| PUT | `/admin/exams/{id}` | `ExamUpdate` | `ExamOut` |
| DELETE | `/admin/exams/{id}` | — | `{ message }` |

---

## Backend Extensions — Cambios Técnicos

### BE-EXT-1: Campo is_admin

**Archivo**: `app/models/student.py`
```python
is_admin: Mapped[bool] = mapped_column(Boolean, default=False)
```

**Archivo**: `app/schemas/schemas.py` — agregar `is_admin: bool` a `StudentOut`

**Archivo**: `app/utils/seed_db.py` — agregar `is_admin=True` al usuario admin

---

### BE-EXT-2/3/4: Admin Router

**Archivo nuevo**: `app/routers/admin_router.py`

```
Dependency get_current_admin:
  └── get_current_student → verifica student.is_admin → 403 si False

Endpoints:
  GET  /admin/sessions        → paginado, filtros por status y score
  GET  /admin/sessions/{id}/evidence → ProctoringLog[] con presigned_url
  GET  /exams                 → exámenes activos (para alumnos también)
  POST /admin/exams           → crear examen
  PUT  /admin/exams/{id}      → actualizar examen
  DELETE /admin/exams/{id}    → soft delete (is_active=False)
```

**Archivo**: `app/main.py` — agregar `app.include_router(admin_router.router, prefix=PREFIX)`

---

## Vite Config (Proxy para desarrollo)

```typescript
// vite.config.ts
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': '/src' }
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/api/v1/ws': {
        target: 'ws://localhost:8000',
        ws: true,
        changeOrigin: true,
      }
    }
  }
})
```

---

## Consideraciones de Seguridad

- Token JWT en Zustand (memoria): se pierde al recargar → el alumno vuelve a hacer login. Aceptable para sesión de examen.
- Interceptor 401: llama `auth.store.logout()` + `navigate('/login')` — no expone el token en ningún log.
- Las presigned URLs de MinIO tienen TTL de 2 horas — no se almacenan en frontend más allá del renderizado.
- `getDisplayMedia()` requiere gesto del usuario y permiso explícito — no puede ser llamado de forma silenciosa.
- El `BlockedModal` tiene `pointer-events: none` en el fondo y sin botón de cierre — el alumno no puede ignorarlo.

---

## Routing

```
/                          → redirect /login
/login                     → LoginPage (pública)
/register                  → RegisterPage (pública)
/biometric-consent         → BiometricConsentPage (ProtectedRoute)
/upload-photo              → UploadReferencePhotoPage (ProtectedRoute)
/exams                     → ExamListPage (ProtectedRoute + guard biometric)
/exams/:examId/setup       → PreExamSetupPage (ProtectedRoute + guard biometric)
/exam/:sessionId/active    → ActiveExamPage (ProtectedRoute)
/sessions/:sessionId/report → PostExamReportPage (ProtectedRoute)
/admin                     → AdminDashboardPage (AdminRoute)
/admin/sessions/:id        → SessionDetailPage (AdminRoute)
/admin/exams               → ExamManagementPage (AdminRoute)
/admin/exams/new           → ExamManagementPage modo crear (AdminRoute)
```

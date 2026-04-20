# Tasks: Frontend PROCTERING — React SPA (Alumno + Admin)

---

## Phase 1: Fundación del Proyecto

- [ ] 1.1 Crear proyecto Vite: `npm create vite@latest proctoring-frontend -- --template react-ts` en la raíz de `PROCTERING/`
- [ ] 1.2 Instalar dependencias base: `react-router-dom@6`, `axios`, `zustand`, `@tanstack/react-query`, `react-hook-form`, `zod`, `@hookform/resolvers`
- [ ] 1.3 Instalar dependencias UI: `tailwindcss`, `@tailwindcss/vite`, `clsx`, `tailwind-merge`
- [ ] 1.4 Instalar shadcn/ui: `npx shadcn@latest init` → configurar con Tailwind + TypeScript
- [ ] 1.5 Agregar componentes shadcn necesarios: `button`, `card`, `input`, `label`, `badge`, `dialog`, `form`, `alert`, `spinner`
- [ ] 1.6 Crear `vite.config.ts` con alias `@/` → `src/` y proxy `/api` → `http://localhost:8000` y `/api/v1/ws` → `ws://localhost:8000` (ws: true)
- [ ] 1.7 Crear `tsconfig.json` con path alias `@/*: ["./src/*"]`
- [ ] 1.8 Crear estructura de carpetas completa: `src/features/{auth,exam,proctoring,admin}`, `src/shared/{api,stores,hooks,components}`, `src/routes/`
- [ ] 1.9 Crear `src/shared/api/client.ts`: instancia axios con `baseURL: '/api/v1'`, interceptor request que inyecta `Authorization: Bearer {token}` desde Zustand, interceptor response que llama `logout()` + `navigate('/login')` en 401
- [ ] 1.10 Crear `src/shared/stores/auth.store.ts` (Zustand): `{ token: string | null, student: StudentOut | null, setAuth(token, student), logout() }` — sin persistencia a localStorage
- [ ] 1.11 Crear `src/shared/stores/exam.store.ts` (Zustand): `{ sessionId: number | null, score: number, wsStatus: 'connected'|'disconnected'|'reconnecting', examStatus: SessionStatus | null, setSession, setScore, setWsStatus, setExamStatus, reset() }`
- [ ] 1.12 Crear `src/routes/ProtectedRoute.tsx`: si `!auth.store.token` → redirect `/login?returnTo={pathname}`
- [ ] 1.13 Crear `src/routes/AdminRoute.tsx`: ProtectedRoute + si `!student.is_admin` → redirect `/exams`
- [ ] 1.14 Crear `src/routes/AppRouter.tsx` con `createBrowserRouter` y todas las rutas definidas en el diseño
- [ ] 1.15 Crear `src/main.tsx`: envolver con `QueryClientProvider`, `RouterProvider` (AppRouter)

---

## Phase 2: Auth — Login, Registro y Enrolamiento Biométrico

*Depende de Phase 1.*

- [ ] 2.1 Crear `src/shared/api/auth.api.ts`: funciones `register(data)`, `login(email, pass)` (form-data), `biometricConsent()`, `uploadReferencePhoto(file: File)`, `getMe()`
- [ ] 2.2 Crear `src/features/auth/hooks/useAuth.ts`: wrappea las llamadas de `auth.api.ts` con lógica de `setAuth`/`logout` del store
- [ ] 2.3 Crear `src/features/auth/pages/LoginPage.tsx`: formulario con React Hook Form + Zod (`email` + `password`), llama `useAuth.login()`, en éxito redirige a `/exams` o `?returnTo`
- [ ] 2.4 Crear `src/features/auth/pages/RegisterPage.tsx`: formulario con validación (email, nombre, password ≥ 8 chars), llama `useAuth.register()`, en éxito redirige a `/login`
- [ ] 2.5 Crear `src/shared/hooks/useCamera.ts`: abstracción de `getUserMedia({ video: true, audio: false })`, expone `stream: MediaStream | null`, `isReady: bool`, `error: string | null`, y `captureFrame(): Promise<Blob>` (dibuja en canvas, exporta JPEG)
- [ ] 2.6 Crear `src/shared/components/PhotoCapture.tsx`: recibe `stream` de `useCamera`, renderiza `<video>` en vivo, botón "Capturar" que llama `captureFrame()`, muestra preview de la foto capturada con botón "Repetir"
- [ ] 2.7 Crear `src/features/auth/pages/BiometricConsentPage.tsx`: texto del consentimiento (GDPR/Ley 25.326), checkbox obligatorio, botón "Aceptar", llama `POST /auth/biometric-consent`, redirige a `/upload-photo`
- [ ] 2.8 Crear `src/features/auth/pages/UploadReferencePhotoPage.tsx`: usa `PhotoCapture` + botón alternativo de "Subir archivo", llama `POST /auth/upload-reference-photo`, maneja error "No se detectó rostro"
- [ ] 2.9 Actualizar `ProtectedRoute` para incluir guards de biometría: si `!student.biometric_consent` → redirect `/biometric-consent`; si `!student.reference_photo_url` → redirect `/upload-photo`; excepto cuando la ruta destino ya ES esas páginas

---

## Phase 3: Exam — Pre-examen y Verificación de Identidad

*Depende de Phase 2.*

- [ ] 3.1 Crear `src/shared/api/session.api.ts`: funciones `createSession(data)`, `verifyIdentity(sessionId, photo: File)`, `finishSession(sessionId)`, `getReport(sessionId)`
- [ ] 3.2 Crear `src/features/exam/hooks/useExams.ts`: React Query `useQuery` sobre `GET /exams`, devuelve lista de exámenes activos
- [ ] 3.3 Crear `src/features/exam/hooks/useSession.ts`: wrappea `session.api.ts` con mutaciones de React Query
- [ ] 3.4 Crear `src/features/exam/pages/ExamListPage.tsx`: grid de tarjetas con título, duración, nivel de rigor (badge), ventana horaria; botón "Iniciar" que navega a `/exams/{id}/setup`; exámenes fuera de ventana horaria muestran badge "No disponible" y botón deshabilitado
- [ ] 3.5 Crear `src/features/exam/pages/PreExamSetupPage.tsx`:
  - Paso 1: T&C con checkbox obligatorio
  - Paso 2: Solicitar screen share (`getDisplayMedia`) si el examen lo requiere
  - Paso 3: `POST /sessions/create` → obtener `sessionId`
  - Paso 4: Captura de foto con `PhotoCapture` → `POST /sessions/{id}/verify-identity`
  - Si verificado → `exam.store.setSession(sessionId)` → navigate `/exam/{sessionId}/active`
  - Si fallo → mostrar mensaje del servidor + permitir reintentar (máx 3 veces)
- [ ] 3.6 Crear `src/features/exam/pages/PostExamReportPage.tsx`: llama `GET /sessions/{id}/report`, muestra score final con indicador de color, tabla de incidentes agrupados por severidad, timestamp y descripción de cada evento

---

## Phase 4: Proctoring — Sesión Activa (núcleo)

*Depende de Phase 3. Es la fase más crítica.*

- [ ] 4.1 Crear `src/shared/api/proctoring.api.ts`: funciones `sendBrowserEvent(data)`, `uploadWebcamSnapshot(sessionId, photo: Blob)`, `uploadScreenSnapshot(sessionId, screenshot: Blob)`, `getCurrentScore(sessionId)`
- [ ] 4.2 Crear `src/features/proctoring/hooks/useWebSocket.ts`:
  - Conecta a `WS /api/v1/ws/session/{id}?token={jwt}` en `useEffect`
  - Maneja mensajes: `score_update` → `exam.store.setScore()`, `session_blocked` → callback, `session_paused` → callback, `snapshot_request` → dispara captura, `pong` → actualiza score
  - Reconexión con backoff: 500ms → 1s → 2s → 4s → 8s → 16s → máx 30s
  - Actualiza `exam.store.wsStatus` en cada transición
  - Cleanup en unmount: `ws.close()`
- [ ] 4.3 Crear `src/features/proctoring/hooks/useHeartbeat.ts`: `setInterval` de 15s que llama `ws.send({ type: "heartbeat", timestamp: new Date().toISOString() })`; cleanup en unmount
- [ ] 4.4 Crear `src/features/proctoring/hooks/useBrowserEvents.ts`:
  - `document.addEventListener('visibilitychange', ...)` → si `hidden` → `sendBrowserEvent({ session_id, event_type: 'tab_change' })`
  - `window.addEventListener('blur', ...)` → `tab_change`
  - `document.addEventListener('copy', ...)` + `paste` → `copy_paste_used`
  - `window.addEventListener('resize', ...)` con debounce 500ms → `window_resize`
  - `document.addEventListener('fullscreenchange', ...)` → si salió → `fullscreen_exit`
  - Cleanup de todos los listeners en unmount
- [ ] 4.5 Crear `src/features/proctoring/hooks/useWebcamSnapshots.ts`: `setInterval` con intervalo aleatorio (30-90s), llama `useCamera.captureFrame()` → `uploadWebcamSnapshot(sessionId, blob)`; expone método `triggerImmediate()` para snapshot_request del WS; cleanup en unmount
- [ ] 4.6 Crear `src/features/proctoring/hooks/useScreenShare.ts`:
  - `getDisplayMedia({ video: true })` guardado como `stream: MediaStream | null`
  - Escucha el evento `stream.getVideoTracks()[0].addEventListener('ended', ...)` → `sendBrowserEvent({ event_type: 'screen_share_disabled' })` + setIsActive(false)
  - `setInterval` (60-90s random) que captura frame del stream con canvas → `uploadScreenSnapshot(sessionId, blob)`
  - Expone `isActive: bool`, `startScreenShare()`, `stopScreenShare()`
  - Cleanup en unmount
- [ ] 4.7 Crear `src/features/proctoring/components/ScoreIndicator.tsx`: lee `exam.store.score`; ≥70 → verde, 31-69 → amarillo, ≤30 → rojo; muestra número + barra de progreso
- [ ] 4.8 Crear `src/features/proctoring/components/CameraFeed.tsx`: recibe `stream` de `useCamera`; renderiza `<video autoPlay muted playsInline>` pequeño (60x80px esquina); muestra badge "🔴 EN VIVO"
- [ ] 4.9 Crear `src/features/proctoring/components/ScreenShareBadge.tsx`: recibe `isActive` de `useScreenShare`; muestra badge verde "Pantalla compartida" o badge rojo parpadeante "Sin pantalla compartida"
- [ ] 4.10 Crear `src/features/proctoring/components/BlockedModal.tsx`: `Dialog` fullscreen sin botón de cierre, con razón del bloqueo y mensaje "Contactá a tu docente"; `pointer-events: none` en el overlay para que no se pueda cerrar
- [ ] 4.11 Crear `src/features/proctoring/components/PausedAlert.tsx`: banner superior amarillo con "Sesión pausada. Reconectando..." que desaparece cuando llega `session_resumed`
- [ ] 4.12 Crear `src/features/proctoring/pages/ActiveExamPage.tsx`:
  - Monta todos los hooks: `useCamera`, `useWebSocket`, `useHeartbeat`, `useBrowserEvents`, `useWebcamSnapshots`, `useScreenShare`
  - Renderiza: `ScoreIndicator`, `CameraFeed`, `ScreenShareBadge` en overlay persistente
  - Muestra `BlockedModal` cuando `examStatus === 'blocked'`
  - Muestra `PausedAlert` cuando `examStatus === 'paused'`
  - Área central vacía (reservada para el contenido real del examen en futuras fases)
  - Botón "Finalizar Examen" que llama `POST /sessions/{id}/finish` → navigate al reporte

---

## Phase 5: Backend Extensions (be-ext-1 a be-ext-4)

*Paralela a Phases 3 y 4. Bloquea Phase 6.*

- [ ] 5.1 Agregar `is_admin: Mapped[bool] = mapped_column(Boolean, default=False)` en `proctoring-backend/app/models/student.py`
- [ ] 5.2 Agregar `is_admin: bool` al schema `StudentOut` en `proctoring-backend/app/schemas/schemas.py`
- [ ] 5.3 Agregar schemas nuevos en `schemas.py`: `ExamCreate`, `ExamUpdate`, `ExamOut`, `AdminSessionOut` (con datos del alumno/examen), `EvidenceLogOut` (log + `presigned_url`)
- [ ] 5.4 Actualizar `proctoring-backend/app/utils/seed_db.py`: agregar `is_admin=True` al usuario `admin@test.com`
- [ ] 5.5 Crear `proctoring-backend/app/routers/admin_router.py`:
  - Dependency `get_current_admin`: llama `get_current_student` + verifica `student.is_admin`, raise 403 si no
  - `GET /admin/sessions`: query paginada con filtros opcionales `status`, `min_score`, `max_score`; devuelve `AdminSessionOut[]`
  - `GET /admin/sessions/{id}/evidence`: devuelve `ProctoringLog[]` donde cada log con `evidence_url` tiene también `presigned_url` generada por `StorageService.get_presigned_url()`
  - `GET /exams`: lista exámenes activos (sin autenticación admin, para alumnos también)
  - `POST /admin/exams`: crea `Exam` con datos del body `ExamCreate`
  - `PUT /admin/exams/{id}`: actualiza campos del examen
  - `DELETE /admin/exams/{id}`: soft delete → `exam.is_active = False`
- [ ] 5.6 Registrar el nuevo router en `proctoring-backend/app/main.py`: `app.include_router(admin_router.router, prefix=PREFIX)`
- [ ] 5.7 Ejecutar `pytest proctoring-backend/tests/ -v` → verificar que todos los tests existentes siguen en verde

---

## Phase 6: Admin Panel Frontend

*Depende de Phase 5.*

- [ ] 6.1 Crear `src/shared/api/admin.api.ts`: funciones `getAdminSessions(filters)`, `getEvidence(sessionId)`, `getExams()`, `createExam(data)`, `updateExam(id, data)`, `deleteExam(id)`
- [ ] 6.2 Crear `src/features/admin/hooks/useAdminSessions.ts`: React Query con `getAdminSessions`, soporte de filtros reactivos
- [ ] 6.3 Crear `src/features/admin/hooks/useEvidence.ts`: React Query `useQuery` sobre `getEvidence(sessionId)`, habilitado solo cuando `sessionId !== null`
- [ ] 6.4 Crear `src/features/admin/components/RiskBadge.tsx`: score < 50 → rojo "ALTO RIESGO", 50-69 → amarillo "REVISAR", ≥70 → verde "OK"
- [ ] 6.5 Crear `src/features/admin/components/SessionsTable.tsx`: tabla paginada con columnas: Alumno, Examen, Score (con RiskBadge), Estado, Inicio, Duración, Acción (ver detalle)
- [ ] 6.6 Crear `src/features/admin/pages/AdminDashboardPage.tsx`: header con filtros (select de status, range de score), `SessionsTable`, link a `/admin/sessions/{id}` en cada fila
- [ ] 6.7 Crear `src/features/admin/components/EvidenceTimeline.tsx`: lista vertical de eventos con: badge de severidad coloreado, icono por tipo de evento, descripción, timestamp, puntos deducidos; si tiene `presigned_url` → muestra thumbnail 80x60px clickeable que abre la imagen en `window.open(presigned_url, '_blank')`
- [ ] 6.8 Crear `src/features/admin/pages/SessionDetailPage.tsx`: header con datos del alumno + examen + score final; `EvidenceTimeline` con los logs de la sesión; botón "Volver al dashboard"
- [ ] 6.9 Crear `src/features/admin/components/ExamForm.tsx`: React Hook Form con Zod para todos los campos de `Exam`: título, descripción, duración, available_from/until, rigor_level (select), checkboxes para require_face_detection, require_screen_share, block_on_phone_detection, block_on_second_face
- [ ] 6.10 Crear `src/features/admin/pages/ExamManagementPage.tsx`: tabla de exámenes con acciones editar/desactivar; botón "Nuevo Examen" que abre modal con `ExamForm`; submit llama create o update según el modo

---

## Phase 7: Verificación End-to-End

- [ ] 7.1 Verificar flujo Auth: registro → consent → upload foto → login exitoso con `alumno@test.com`
- [ ] 7.2 Verificar guards: acceder a `/exams` sin token → redirect login; acceder sin foto de referencia → redirect upload-photo
- [ ] 7.3 Verificar Pre-examen: seleccionar examen → aceptar T&C → screen share → foto webcam → verificación exitosa → activar sesión
- [ ] 7.4 Verificar WebSocket: conectar a sesión activa → ver score en tiempo real; cambiar de pestaña → score baja → indicador actualiza
- [ ] 7.5 Verificar Heartbeat: abrir DevTools Network → confirmar mensajes `heartbeat` cada ~15s
- [ ] 7.6 Verificar Snapshots: abrir MinIO Console (`localhost:9001`) → después de 30-90s confirmar que aparecen imágenes en `proctoring-evidence/sessions/{id}/webcam/`
- [ ] 7.7 Verificar Bloqueo: en DevTools → enviar manualmente event con severidad HIGH (phone_detected) → confirmar que score baja 50 pts → si llega a 0 → modal bloqueo
- [ ] 7.8 Verificar Reconexión WS: desconectar red 5s → confirmar banner "Reconectando..." → reconectar → confirmar que desaparece
- [ ] 7.9 Verificar Reporte: finalizar sesión → ver reporte con todos los incidentes registrados
- [ ] 7.10 Verificar Admin: login con `admin@test.com` → ver dashboard con sesiones → abrir detalle → ver timeline → click en thumbnail → imagen abre en nueva pestaña
- [ ] 7.11 Verificar CRUD Exámenes: admin crea nuevo examen → alumno lo ve en `/exams` → admin lo desactiva → desaparece de la lista
- [ ] 7.12 Ejecutar `pytest proctoring-backend/tests/ -v` → todos los tests pasan
- [ ] 7.13 Verificar `AdminRoute`: alumno sin is_admin intenta acceder a `/admin` → redirect a `/exams` con mensaje de error

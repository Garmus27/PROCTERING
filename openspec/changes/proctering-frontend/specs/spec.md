# Delta Specs: Frontend PROCTERING — React SPA (Alumno + Admin)

---

## Dominio: auth

### ADDED Requirements

---

#### Requirement: Registro de Alumno
> Referencia: HU-001, RF6

El sistema MUST permitir a un alumno registrarse con email, nombre completo y contraseña.

##### Scenario: Registro exitoso

- GIVEN que el usuario está en `/register` y no tiene cuenta
- WHEN completa el formulario con email válido, nombre y contraseña ≥ 8 caracteres y envía
- THEN el sistema llama `POST /auth/register`
- AND redirige a `/login` con un mensaje de éxito visible

##### Scenario: Email duplicado

- GIVEN que el email ya existe en el sistema
- WHEN el usuario intenta registrarse con ese email
- THEN el formulario muestra el error "Ya existe una cuenta con ese email"
- AND NO redirige

##### Scenario: Contraseña débil

- GIVEN que el usuario está completando el registro
- WHEN ingresa una contraseña de menos de 8 caracteres
- THEN el formulario muestra el error de validación ANTES de enviar al servidor

---

#### Requirement: Login con JWT
> Referencia: HU-001

El sistema MUST autenticar al alumno y almacenar el token exclusivamente en memoria (Zustand).

##### Scenario: Login exitoso

- GIVEN que el alumno tiene cuenta activa
- WHEN ingresa credenciales correctas en `/login`
- THEN el sistema llama `POST /auth/token` con `application/x-www-form-urlencoded`
- AND guarda el token en el store de Zustand (NO en localStorage ni sessionStorage)
- AND redirige a `/exams`

##### Scenario: Credenciales incorrectas

- GIVEN que el alumno existe pero la contraseña es incorrecta
- WHEN intenta hacer login
- THEN muestra el error "Credenciales incorrectas" en el formulario
- AND NO almacena ningún token

##### Scenario: Persistencia de ruta protegida

- GIVEN que el alumno no está autenticado
- WHEN intenta acceder a `/exams` directamente
- THEN es redirigido a `/login?returnTo=/exams`
- AND después de autenticarse es redirigido a `/exams`

---

#### Requirement: Consentimiento Biométrico
> Referencia: HU-001, RF6, RNF4

El sistema MUST requerir consentimiento explícito antes de activar la cámara o procesar datos biométricos.

##### Scenario: Aceptar consentimiento

- GIVEN que el alumno autenticado tiene `biometric_consent === false`
- WHEN acepta el consentimiento en `/biometric-consent`
- THEN el sistema llama `POST /auth/biometric-consent` con `{ accepted: true }`
- AND redirige a `/upload-photo`

##### Scenario: Guard de consentimiento

- GIVEN que el alumno no ha dado consentimiento biométrico
- WHEN intenta acceder a `/upload-photo` o `/exams`
- THEN es redirigido a `/biometric-consent`

---

#### Requirement: Foto de Referencia (DNI/webcam)
> Referencia: HU-001, RF6

El sistema MUST permitir capturar la foto de referencia desde la webcam o subir un archivo.

##### Scenario: Captura desde webcam

- GIVEN que el alumno está en `/upload-photo` y dio consentimiento biométrico
- WHEN permite el acceso a la cámara y presiona "Capturar"
- THEN el sistema captura el frame como JPEG
- AND muestra una preview antes de confirmar

##### Scenario: Confirmar y subir foto

- GIVEN que el alumno tiene una foto capturada o seleccionada
- WHEN presiona "Confirmar y subir"
- THEN el sistema llama `POST /auth/upload-reference-photo` con multipart/form-data
- AND si el servidor detecta un rostro → redirige a `/exams`
- AND si el servidor no detecta rostro → muestra "No se detectó rostro. Intentá con mejor iluminación."

##### Scenario: Guard de foto de referencia

- GIVEN que el alumno tiene consentimiento pero no tiene foto de referencia (`reference_photo_url === null`)
- WHEN intenta acceder a `/exams`
- THEN es redirigido a `/upload-photo`

---

## Dominio: exam

### ADDED Requirements

---

#### Requirement: Lista de Exámenes Disponibles
> Referencia: HU-001

El sistema SHOULD mostrar los exámenes disponibles para el alumno autenticado.

##### Scenario: Ver exámenes activos

- GIVEN que el alumno completó el enrolamiento biométrico
- WHEN accede a `/exams`
- THEN ve una lista de tarjetas con título, duración, nivel de rigor y ventana de disponibilidad
- AND los exámenes fuera de la ventana de tiempo aparecen deshabilitados

---

#### Requirement: Verificación de Identidad Inicial
> Referencia: HU-001, RF6

El sistema MUST verificar la identidad del alumno antes de activar la sesión.

##### Scenario: Verificación exitosa

- GIVEN que el alumno seleccionó un examen y está en la página de pre-examen
- WHEN el sistema crea la sesión (`POST /sessions/create`) y el alumno captura su foto
- AND envía la foto a `POST /sessions/{id}/verify-identity`
- THEN el servidor confirma `verified: true`
- AND el sistema redirige a `/exam/{session_id}/active`

##### Scenario: Verificación fallida — continuar intentando

- GIVEN que la verificación devuelve `verified: false`
- WHEN el sistema recibe la respuesta
- THEN muestra el mensaje del servidor ("asegurate de estar bien iluminado...")
- AND permite volver a capturar la foto (máximo 3 intentos en esta fase)

##### Scenario: Acepar Términos y Condiciones

- GIVEN que el alumno está en la página de pre-examen
- WHEN intenta iniciar la sesión
- THEN el sistema MUST mostrar los T&C y requerir aceptación explícita (`terms_accepted: true`)
- AND el campo `terms_accepted` en el payload MUST ser `true`

---

## Dominio: proctoring

### ADDED Requirements

---

#### Requirement: Conexión WebSocket Persistente
> Referencia: HU-003, RF5

El sistema MUST mantener una conexión WebSocket activa durante todo el examen con reconexión automática.

##### Scenario: Conexión inicial

- GIVEN que la sesión fue activada (`status: ACTIVE`)
- WHEN el alumno entra a `/exam/{id}/active`
- THEN el hook `useWebSocket` conecta a `WS /api/v1/ws/session/{id}?token={jwt}`
- AND muestra indicador "Conectado" en la UI

##### Scenario: Reconexión automática con backoff

- GIVEN que la conexión WebSocket se cae
- WHEN el sistema detecta el cierre
- THEN intenta reconectar después de 500ms
- AND si falla, espera 1s, 2s, 4s, 8s, con un máximo de 30s entre intentos
- AND muestra un indicador "Reconectando..." durante los reintentos

##### Scenario: Sesión pausada por heartbeat perdido

- GIVEN que el WS está conectado pero el servidor no recibe heartbeat por 30s
- WHEN el servidor envía `{ type: "session_paused", data: { reason: "..." } }`
- THEN la UI muestra un aviso "Sesión pausada: pérdida de conexión detectada"
- AND al reconectar el WS, el servidor envía `session_resumed` y la UI vuelve al estado activo

---

#### Requirement: Heartbeat
> Referencia: RF5

El sistema MUST enviar un heartbeat al servidor cada 15 segundos.

##### Scenario: Heartbeat periódico

- GIVEN que el WebSocket está conectado y la sesión está activa
- WHEN pasan 15 segundos desde el último heartbeat
- THEN el cliente envía `{ type: "heartbeat", timestamp: "ISO8601" }` por el WebSocket
- AND el servidor responde con `{ type: "pong", data: { score: N, timestamp: "..." } }`
- AND el store actualiza el score con el valor recibido

---

#### Requirement: Indicadores de Estado en Tiempo Real
> Referencia: HU-003

El sistema MUST mostrar al alumno el estado de cámara, screen share y score de confianza.

##### Scenario: Score actualizado en tiempo real

- GIVEN que la sesión está activa
- WHEN el servidor envía `{ type: "score_update", data: { score: N, event: "tab_change" } }`
- THEN el indicador de score actualiza el valor visualmente
- AND si score ≤ 30 → color rojo
- AND si score entre 31-69 → color amarillo
- AND si score ≥ 70 → color verde

##### Scenario: Bloqueo de sesión

- GIVEN que el alumno está en sesión activa
- WHEN el servidor envía `{ type: "session_blocked", data: { reason: "...", score: 0 } }`
- THEN se muestra un modal de bloqueo que cubre toda la pantalla
- AND el modal NO puede cerrarse
- AND indica la razón del bloqueo y que debe contactar al docente

##### Scenario: Indicador de cámara activa

- GIVEN que el alumno inició la sesión y la cámara está activa
- WHEN la UI renderiza el `ActiveExamPage`
- THEN muestra un badge/indicador visual de "Cámara activa" (HU-003)
- AND si el `getUserMedia` falla o el stream se detiene → muestra advertencia prominente

##### Scenario: Indicador de screen share

- GIVEN que el screen share está activo
- WHEN la pantalla se está compartiendo
- THEN muestra badge "Pantalla compartida activa"
- AND si el stream de pantalla se corta
- THEN envía `POST /proctoring/browser-event` con `event_type: "screen_share_disabled"`
- AND muestra advertencia al alumno para volver a activar el screen share

---

#### Requirement: Captura de Snapshots de Webcam
> Referencia: HU-003, RF1, RF2

El sistema MUST capturar y enviar fotos de la webcam periódicamente.

##### Scenario: Captura periódica

- GIVEN que la sesión está activa y la cámara tiene stream
- WHEN pasan entre 30 y 90 segundos (intervalo aleatorio)
- THEN el sistema captura un frame del video como JPEG
- AND envía `POST /proctoring/{id}/snapshot/webcam` con la imagen
- AND el servidor encola el análisis de IA en background (face detection + YOLO)

##### Scenario: Snapshot solicitado por servidor

- GIVEN que el servidor envía `{ type: "snapshot_request", data: { types: ["webcam"] } }`
- WHEN el cliente recibe el mensaje
- THEN captura y envía el snapshot inmediatamente (fuera del ciclo periódico)

---

#### Requirement: Captura de Screen Share
> Referencia: RF1, RF2

El sistema SHOULD capturar y enviar screenshots periódicamente.

##### Scenario: Solicitar screen share al inicio del examen

- GIVEN que el alumno está en `PreExamSetupPage` y el examen requiere screen share
- WHEN el sistema solicita `getDisplayMedia()`
- THEN el browser muestra el diálogo nativo de selección de pantalla
- AND si el alumno rechaza → muestra advertencia "El examen requiere compartir pantalla"
- AND bloquea el inicio hasta que se acepte

##### Scenario: Captura periódica de pantalla

- GIVEN que el stream de pantalla está activo
- WHEN pasan entre 60 y 90 segundos (intervalo aleatorio)
- THEN captura un frame del stream y envía `POST /proctoring/{id}/snapshot/screen`

---

#### Requirement: Registro de Eventos de Navegador
> Referencia: HU-002, RF3

El sistema MUST registrar comportamientos sospechosos del alumno en el navegador.

##### Scenario: Cambio de pestaña

- GIVEN que la sesión está activa
- WHEN el alumno cambia a otra pestaña o pierde el foco de la ventana (`visibilitychange` o `blur`)
- THEN el sistema envía `POST /proctoring/browser-event` con `event_type: "tab_change"`
- AND la respuesta incluye el nuevo score
- AND si el score cayó → el WS actualiza el indicador en el próximo `score_update`

##### Scenario: Uso de copy/paste

- GIVEN que la sesión está activa
- WHEN el alumno usa Ctrl+C, Ctrl+V o el menú contextual copiar/pegar
- THEN el sistema envía `event_type: "copy_paste_used"`

##### Scenario: Salida de pantalla completa

- GIVEN que la sesión está activa en modo fullscreen
- WHEN el alumno presiona Escape o sale del modo fullscreen
- THEN el sistema envía `event_type: "fullscreen_exit"`

##### Scenario: Screen share desactivado

- GIVEN que el stream de `getDisplayMedia` estaba activo
- WHEN el alumno lo detiene (cierra el prompt del browser)
- THEN el sistema envía `event_type: "screen_share_disabled"` con severidad HIGH
- AND muestra un aviso urgente para reactivar el screen share

---

## Dominio: admin

### ADDED Requirements

---

#### Requirement: Dashboard de Sesiones para Admin
> Referencia: HU-006, RF5

El sistema MUST mostrar al administrador las sesiones de examen ordenadas por prioridad de revisión.

##### Scenario: Ver dashboard

- GIVEN que el usuario autenticado tiene `is_admin === true`
- WHEN accede a `/admin`
- THEN ve una tabla con todas las sesiones paginadas
- AND ordenadas por `confidence_score` ascendente (las más sospechosas primero)
- AND con badges de riesgo: ALTO (score < 50, rojo), MEDIO (50-69, amarillo), OK (≥ 70, verde)

##### Scenario: Filtrar por estado o score

- GIVEN que el admin está en el dashboard
- WHEN aplica filtros de estado (BLOCKED, FINISHED, ACTIVE) o rango de score
- THEN la tabla se actualiza mostrando solo las sesiones que coinciden

##### Scenario: Admin sin permisos

- GIVEN que un alumno normal (sin `is_admin`) intenta acceder a `/admin`
- WHEN el `AdminRoute` verifica sus permisos
- THEN es redirigido a `/exams` con un mensaje "Acceso no autorizado"

---

#### Requirement: Timeline de Evidencia
> Referencia: HU-005, RF4, RF5

El sistema MUST mostrar al admin una línea de tiempo de eventos con acceso a las evidencias.

##### Scenario: Ver timeline de una sesión

- GIVEN que el admin selecciona una sesión en el dashboard
- WHEN accede a `/admin/sessions/{id}`
- THEN ve la información del alumno, examen, score final y duración
- AND una línea de tiempo vertical con todos los eventos de `ProctoringLog`
- AND cada evento muestra: tipo, severidad (badge coloreado), descripción, timestamp y puntos deducidos

##### Scenario: Ver imagen de evidencia

- GIVEN que un evento tiene `evidence_url` asociada
- WHEN el admin hace click en el thumbnail
- THEN el sistema obtiene la presigned URL del backend (`GET /admin/sessions/{id}/evidence`)
- AND abre la imagen en full size en una nueva pestaña o modal
- AND la URL tiene un tiempo de expiración de 2 horas (según `StorageService`)

---

#### Requirement: Gestión de Exámenes (Admin)
> Referencia: HU-004

El sistema MUST permitir al admin crear y configurar exámenes.

##### Scenario: Crear examen

- GIVEN que el admin está en `/admin/exams/new`
- WHEN completa el formulario con título, duración, ventana horaria y nivel de rigor
- AND activa/desactiva opciones: require_face_detection, require_screen_share, block_on_phone_detection, block_on_second_face
- THEN el sistema llama `POST /admin/exams`
- AND el examen aparece en la lista de `/exams` para los alumnos

##### Scenario: Editar examen existente

- GIVEN que el admin selecciona un examen existente
- WHEN modifica los campos y guarda
- THEN el sistema llama `PUT /admin/exams/{id}`
- AND los cambios se reflejan inmediatamente en la lista de alumnos

##### Scenario: Desactivar examen

- GIVEN que el admin quiere retirar un examen
- WHEN presiona "Desactivar"
- THEN el sistema llama `DELETE /admin/exams/{id}` (soft delete: `is_active = false`)
- AND el examen desaparece de la lista de alumnos pero sus sesiones históricas se preservan

---

## Dominio: backend-extensions

### ADDED Requirements

---

#### Requirement: Campo is_admin en Student
> Referencia: BE-EXT-1

El modelo `Student` MUST tener un campo `is_admin: bool` con valor default `False`.

##### Scenario: Usuario admin creado en seed

- GIVEN que se ejecuta `python -m app.utils.seed_db`
- THEN se crea el usuario `admin@test.com` con `is_admin=True`
- AND `StudentOut` schema incluye el campo `is_admin` en la respuesta

---

#### Requirement: Admin Sessions API
> Referencia: BE-EXT-2, HU-006

El backend MUST exponer un endpoint paginado de sesiones para administradores.

##### Scenario: Listar sesiones con filtros

- GIVEN que el request viene con un JWT de un usuario con `is_admin=True`
- WHEN `GET /admin/sessions?status=BLOCKED&min_score=0&max_score=50&page=1`
- THEN devuelve lista paginada de sesiones con datos de alumno y examen
- AND responde 403 si el usuario no es admin

---

#### Requirement: Evidence API con Presigned URLs
> Referencia: BE-EXT-3, HU-005

El backend MUST devolver logs de evidencia con URLs firmadas temporales.

##### Scenario: Obtener evidencia de sesión

- GIVEN que el admin llama a `GET /admin/sessions/{id}/evidence`
- THEN devuelve todos los `ProctoringLog` de la sesión
- AND cada log que tenga `evidence_url` incluye también `presigned_url` con expiración de 2 horas
- AND los logs que no tienen evidencia tienen `presigned_url: null`

---

#### Requirement: Exams CRUD API
> Referencia: BE-EXT-4

El backend MUST exponer endpoints para gestión completa de exámenes.

##### Scenario: CRUD de exámenes (admin)

- GIVEN que el request tiene JWT de admin
- WHEN se llama a `POST /admin/exams`, `PUT /admin/exams/{id}`, o `DELETE /admin/exams/{id}`
- THEN el sistema crea, actualiza o desactiva el examen respectivamente

##### Scenario: Listado de exámenes (alumnos)

- GIVEN que el alumno está autenticado
- WHEN llama a `GET /exams`
- THEN recibe solo exámenes con `is_active=True` y dentro de su ventana de disponibilidad

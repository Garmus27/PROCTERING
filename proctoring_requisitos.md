# Proyecto Kiro - Módulo de Supervisión (Proctoring)
## Historias de Usuario y Requisitos

---

## 📋 Historias de Usuario (User Stories)

Las historias de usuario se han dividido por los roles principales: el **Alumno** (Candidato) y el **Proctor/Administrador**.

### Para el Alumno

#### HU-001: Validación de Identidad
```
Como alumno,
quiero realizar un escaneo facial y de mi DNI antes de empezar,
para asegurar que mi identidad está verificada.
```

**Criterios de Aceptación:**
- El sistema debe solicitar una foto clara del rostro del alumno
- Debe permitir la captura de una imagen del DNI o documento de identidad
- Debe validar la coincidencia entre ambos documentos
- Debe informar al alumno si la validación fue exitosa o fallida
- Debe permitir reintentos en caso de fallo

---

#### HU-002: Entorno Seguro
```
Como alumno,
quiero que el sistema me notifique si alguna aplicación prohibida está abierta,
para poder cerrarla antes de iniciar el examen.
```

**Criterios de Aceptación:**
- El sistema debe escanear aplicaciones en ejecución antes del examen
- Debe mostrar un listado de aplicaciones prohibidas detectadas
- Debe permitir cerrar las aplicaciones desde la interfaz del sistema
- Debe permitir continuar solo cuando todas las apps prohibidas estén cerradas
- Debe mantener un registro de las aplicaciones detectadas

---

#### HU-003: Estado de Conexión y Grabación
```
Como alumno,
quiero ver un indicador de que mi cámara y pantalla se están grabando correctamente,
para tener la tranquilidad de que mi examen es válido.
```

**Criterios de Aceptación:**
- Debe mostrar un indicador visual de grabación de cámara (encendida/apagada)
- Debe mostrar un indicador visual de grabación de pantalla (encendida/apagada)
- Debe mostrar un indicador de grabación de audio (encendido/apagado)
- Debe mostrar la calidad/bitrate de las grabaciones en tiempo real
- Debe alertar si alguno de los streams se cae durante el examen

---

### Para el Administrador / Tutor

#### HU-004: Configuración de Reglas de Supervisión
```
Como tutor,
quiero definir qué comportamientos disparan alertas (ej: ausencia de rostro, detección de múltiples personas),
para personalizar el nivel de seguridad del examen.
```

**Criterios de Aceptación:**
- Debe permitir activar/desactivar cada tipo de alerta por examen
- Debe permitir definir el umbral de sensibilidad para detecciones (bajo, medio, alto)
- Debe permitir establecer tolerancias de tiempo (ej: ausencia de rostro por más de 5 segundos)
- Debe permitir crear perfiles de reglas reutilizables
- Debe guardar historial de configuraciones aplicadas

---

#### HU-005: Revisión de Evidencia
```
Como tutor,
quiero acceder a una línea de tiempo con las capturas de pantalla y video donde la IA detectó irregularidades,
para validar si hubo fraude o no.
```

**Criterios de Aceptación:**
- Debe mostrar una línea de tiempo con todos los eventos detectados
- Debe permitir visualizar capturas de pantalla en alta resolución
- Debe permitir reproducir el video en el momento exacto del evento
- Debe mostrar el tipo de alerta, timestamp y descripción del evento
- Debe permitir descargar la evidencia para análisis posterior
- Debe incluir notas o anotaciones sobre cada evento

---

#### HU-006: Reporte de Integridad
```
Como administrador,
quiero recibir un puntaje de confianza (Trust Score) por cada alumno,
para priorizar cuáles exámenes debo revisar manualmente.
```

**Criterios de Aceptación:**
- Debe calcular un Trust Score de 0-100 para cada sesión de examen
- Debe mostrar el desglose de factores que afectaron la puntuación
- Debe permitir filtrar exámenes por rango de Trust Score
- Debe generar reportes automáticos de exámenes de riesgo
- Debe permitir establecer umbrales de alerta (ej: revisar si Trust Score < 70)

---

## ⚙️ Requisitos Funcionales (RF)

Los requisitos funcionales definen lo que el sistema **debe hacer** técnicamente:

### RF1 - Captura Multimodal
**Descripción:** El sistema debe capturar simultáneamente múltiples fuentes de datos del alumno.

- Captura del flujo de la webcam en resolución mínima 720p
- Captura del audio del micrófono con codec AAC
- Captura de la pantalla completa del monitor en tiempo real
- Sincronización de timestamps entre los tres streams
- Soporte para múltiples monitores (captura del monitor primario)

---

### RF2 - Detección de Objetos e Inteligencia Artificial
**Descripción:** Implementar algoritmos de visión por computadora para detectar anomalías.

- Detección de múltiples rostros en el frame de la cámara
- Detección de dispositivos móviles (teléfonos, tablets)
- Detección de ausencia del usuario frente a la cámara
- Detección de cambios bruscos de postura o distancia
- Generación de alertas en tiempo real para cada detección
- Persistencia de datos de confianza de cada detección (0-100%)

---

### RF3 - Gestión de Eventos de Navegador
**Descripción:** Monitorear el comportamiento del alumno en el navegador y sistema operativo.

- Detección de cambios de pestaña (tab switching)
- Detección de apertura de herramientas de desarrollador (F12, Ctrl+Shift+I)
- Detección de pérdida de foco de la ventana del examen
- Detección de intentos de screenshot o grabación externa
- Registro de aplicaciones que acceden al micrófono o cámara
- Bloqueo de combinaciones de teclas configurables

---

### RF4 - Almacenamiento Cifrado
**Descripción:** Garantizar la seguridad de los datos recopilados mediante cifrado.

- Cifrado AES-256 de video en reposo en el servidor
- Cifrado de audio en reposo
- Cifrado de capturas de pantalla en reposo
- Generación de claves por sesión de examen
- Verificación de integridad mediante hashing (SHA-256)
- Cumplimiento con GDPR y Ley 25.326 (Argentina)

---

### RF5 - Sincronización de Logs
**Descripción:** Generar un registro detallado vinculando alertas de IA con el contenido multimedia.

- Archivo de log JSON con todas las alertas y eventos
- Timestamps con precisión de milisegundos
- Referencia directa al segundo exacto en el video
- Índice de eventos para búsqueda rápida
- Exportación de logs en múltiples formatos (JSON, CSV)
- Correlación de eventos entre diferentes fuentes (cámara, audio, pantalla)

---

### RF6 - Validación de Identidad
**Descripción:** Verificar la identidad del alumno antes del examen.

- Captura de foto frontal del rostro
- Captura de documento de identidad (DNI, pasaporte, etc.)
- Reconocimiento facial para validar coincidencia
- OCR para extraer datos del documento
- Almacenamiento seguro de biométricos
- Generación de reporte de validación

---

### RF7 - Detección de Aplicaciones Prohibidas
**Descripción:** Identificar y alertar sobre software no permitido.

- Escaneo de aplicaciones activas antes del examen
- Detección de aplicaciones prohibidas configurables
- Detección de máquinas virtuales (VMware, VirtualBox, Hyper-V)
- Detección de software de streaming/screencast (OBS, Streamlabs)
- Detección de proxies o VPNs activas
- Bloqueo condicional de inicio del examen

---

## 🛠️ Requisitos No Funcionales (RNF)

Los requisitos no funcionales definen **cómo** debe comportarse el sistema (calidad, rendimiento, seguridad):

### RNF1 - Baja Latencia
**Descripción:** Minimizar el impacto en el rendimiento de la computadora del alumno.

- Captura de video no debe causar lag en la interacción del usuario
- Máximo 5% de uso de CPU para el módulo de proctoring
- Máximo 300MB de memoria RAM utilizada
- Latencia máxima de 2 segundos en detección de eventos
- No debe afectar la ejecución de compiladores o IDEs (Java, Python, etc.)

---

### RNF2 - Resiliencia de Red
**Descripción:** Garantizar continuidad ante desconexiones de internet.

- Cacheo local de eventos cuando la conexión se pierde
- Reintentos automáticos de sincronización con exponential backoff
- Buffer local de video por mínimo 5 minutos
- Notificación clara al alumno cuando falla la conexión
- Reanudación automática cuando se restaura la conexión
- Máximo 30 segundos de pérdida de datos antes de alertar

---

### RNF3 - Seguridad del Cliente
**Descripción:** Dificultar la evasión del sistema mediante técnicas de spoofing.

- Detección de máquinas virtuales (código en ring-0 si es posible)
- Detección de cámaras web virtuales (OBS, cameraplugin)
- Validación de integridad del ejecutable del cliente
- Protección contra inyección de DLLs
- Anti-debugger (detectar si el proceso está siendo debugueado)
- Whitelist de drivers de video válidos

---

### RNF4 - Privacidad (GDPR/Ley 25.326)
**Descripción:** Cumplir con regulaciones de protección de datos personales.

- Consentimiento explícito antes de activar cámara/micrófono
- Transparencia total sobre qué se está grabando
- Opción de "preview" antes de confirmar
- Derecho de acceso a los datos grabados
- Derecho al olvido (eliminación de datos tras período)
- Auditoría de acceso a datos personales
- Política de privacidad clara y accesible

---

### RNF5 - Disponibilidad
**Descripción:** Garantizar acceso confiable al sistema.

- Uptime mínimo del 99.5%
- Redundancia de servidores
- Backup automático cada 6 horas
- Recovery Time Objective (RTO): máximo 15 minutos
- Recovery Point Objective (RPO): máximo 1 hora

---

### RNF6 - Escalabilidad
**Descripción:** Soportar múltiples exámenes simultáneos.

- Capacidad de procesar 1000+ exámenes simultáneos
- Procesamiento de IA asíncrono sin bloquear servidor
- Distribución de carga entre múltiples workers
- Base de datos optimizada para lectura/escritura concurrente

---

### RNF7 - Usabilidad
**Descripción:** Interfaz intuitiva y clara.

- Interfaz en español e inglés
- Guía clara de preparación pre-examen
- Indicadores visuales claros y comprensibles
- Ayuda contextual en cada paso
- Tiempo de setup < 5 minutos

---

## 🏗️ Recomendaciones Técnicas para la Arquitectura

### Backend (FastAPI)
- **WebSockets** para comunicación en tiempo real de heartbeats y estado del alumno
- **Pydantic BaseModel** para validación de logs de eventos (ej: `{"evento": "tab_switch", "timestamp": "2026-04-09T21:05:00"}`)
- **Procesamiento Asíncrono** usando colas de tareas (Celery/RQ) para IA del video, sin bloquear servidor

### Cliente
- **Electron** para aplicación de escritorio multiplataforma, O
- **Extensión de Navegador** (Chrome/Firefox) para menor footprint
- **Threading/Async** nativo para captura de multimedia sin bloqueos

### Almacenamiento
- **MinIO** o similar para almacenamiento de video/screenshots con cifrado
- **PostgreSQL** para metadata y logs estructurados
- **Redis** para caché de estado en tiempo real

### Procesamiento de IA
- **OpenCV** para detección de objetos
- **MediaPipe** para detección de rostros y poses
- **TensorFlow Lite** para inferencia rápida en cliente (sin latencia)

---

## 📊 Matriz de Trazabilidad (Historias ↔ Requisitos)

| Historia | RF1 | RF2 | RF3 | RF4 | RF5 | RF6 | RF7 | RNF1 | RNF2 | RNF3 | RNF4 |
|----------|-----|-----|-----|-----|-----|-----|-----|------|------|------|------|
| HU-001   |     |     |     |     |     | ✓   |     |      |      | ✓    | ✓    |
| HU-002   |     |     |     |     |     |     | ✓   |      |      | ✓    |      |
| HU-003   | ✓   |     | ✓   |     | ✓   |     |     | ✓    | ✓    |      |      |
| HU-004   |     | ✓   | ✓   |     |     |     | ✓   |      |      |      |      |
| HU-005   | ✓   | ✓   | ✓   | ✓   | ✓   |     |     |      |      |      | ✓    |
| HU-006   |     | ✓   |     |     | ✓   |     |     | ✓    |      |      |      |

---

## 📝 Notas Adicionales

- Este documento debe ser revisado y validado con el equipo de desarrollo y stakeholders
- Los requisitos pueden refinarse según feedback de pruebas de usuario
- La seguridad debe ser una consideración continua durante todo el desarrollo
- Se recomienda realizar auditorías de seguridad periódicas
- El cumplimiento legal debe validarse con asesor jurídico local (Argentina)

---

**Versión:** 1.0  
**Fecha:** Abril 2026  
**Autor:** Equipo Kiro  
**Estado:** Borrador - Pendiente Aprobación

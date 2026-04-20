import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useExams } from '@/features/exam/hooks/useExams'
import { useCreateSession, useVerifyIdentity } from '@/features/exam/hooks/useSession'
import { useExamStore } from '@/shared/stores/exam.store'
import { PhotoCapture } from '@/shared/components/PhotoCapture'
import { cn } from '@/lib/utils'

type Step = 'terms' | 'screen-share' | 'create-session' | 'verify-identity'

const MAX_VERIFY_RETRIES = 3

export function PreExamSetupPage() {
  const { examId } = useParams<{ examId: string }>()
  const navigate = useNavigate()
  const { data: exams } = useExams()
  const exam = exams?.find((e) => e.id === Number(examId))

  const createSession = useCreateSession()
  const verifyIdentity = useVerifyIdentity()
  const setSession = useExamStore((s) => s.setSession)

  const [step, setStep] = useState<Step>('terms')
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [screenShareActive, setScreenShareActive] = useState(false)
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null)
  const [sessionId, setSessionId] = useState<number | null>(null)
  const [capturedPhoto, setCapturedPhoto] = useState<File | null>(null)
  const [verifyRetries, setVerifyRetries] = useState(0)
  const [error, setError] = useState<string | null>(null)

  // ─── Paso 1: Aceptar T&C y crear sesión ────────────────────────
  const handleAcceptTerms = async () => {
    setError(null)
    try {
      const session = await createSession.mutateAsync({
        examId: Number(examId),
        termsAccepted: true,
      })
      setSessionId(session.id)

      if (exam?.require_screen_share) {
        setStep('screen-share')
      } else {
        setStep('verify-identity')
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } }
      setError(axiosErr.response?.data?.detail ?? 'Error al crear la sesión')
    }
  }

  // ─── Paso 2: Screen share ───────────────────────────────────────
  const handleRequestScreenShare = async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      })
      setScreenStream(stream)
      setScreenShareActive(true)
      setStep('verify-identity')
    } catch {
      setError('Necesitás compartir tu pantalla para continuar con este examen.')
    }
  }

  // ─── Paso 3: Verificar identidad ───────────────────────────────
  const handleVerifyIdentity = async () => {
    if (!capturedPhoto || !sessionId) return
    setError(null)

    try {
      const result = await verifyIdentity.mutateAsync({
        sessionId,
        photo: capturedPhoto,
      })

      if (result.verified) {
        setSession(sessionId)
        // Pasar el stream de pantalla al store/contexto si existe
        if (screenStream) {
          // El stream se pasará vía navigation state para que ActiveExamPage lo use
        }
        navigate(`/exam/${sessionId}/active`, {
          replace: true,
          state: { hasScreenShare: screenShareActive },
        })
      } else {
        const retries = verifyRetries + 1
        setVerifyRetries(retries)
        setCapturedPhoto(null)
        setError(
          `Verificación fallida: ${result.message}. ` +
          (retries < MAX_VERIFY_RETRIES
            ? `Te quedan ${MAX_VERIFY_RETRIES - retries} intento${MAX_VERIFY_RETRIES - retries !== 1 ? 's' : ''}.`
            : 'Superaste el límite de intentos. Contactá a tu docente.')
        )
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } }
      setError(axiosErr.response?.data?.detail ?? 'Error al verificar identidad')
      setVerifyRetries((r) => r + 1)
      setCapturedPhoto(null)
    }
  }

  if (!exam) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Cargando información del examen...</p>
      </div>
    )
  }

  const stepNumber = { terms: 1, 'screen-share': 2, 'create-session': 2, 'verify-identity': exam.require_screen_share ? 3 : 2 }
  const totalSteps = exam.require_screen_share ? 3 : 2

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-lg rounded-xl border border-gray-200 bg-white p-8 shadow-sm">

        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 text-xs text-gray-400 mb-1">
            {Array.from({ length: totalSteps }, (_, i) => (
              <span
                key={i}
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                  i + 1 < stepNumber[step]
                    ? 'bg-green-500 text-white'
                    : i + 1 === stepNumber[step]
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-400'
                )}
              >
                {i + 1 < stepNumber[step] ? '✓' : i + 1}
              </span>
            ))}
          </div>
          <h1 className="text-xl font-bold text-gray-900">{exam.title}</h1>
          <p className="text-sm text-gray-500">Duración: {exam.duration_minutes} min</p>
        </div>

        {/* ── Paso 1: Términos y condiciones ── */}
        {step === 'terms' && (
          <div>
            <h2 className="mb-3 font-semibold text-gray-800">Términos y condiciones del examen</h2>
            <div className="max-h-48 overflow-y-auto rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600 space-y-2">
              <p>Al iniciar este examen, aceptás las siguientes condiciones:</p>
              <ul className="list-inside list-disc space-y-1">
                <li>Tu cámara y (si corresponde) tu pantalla serán monitoreadas durante todo el examen.</li>
                <li>Se tomarán capturas periódicas para verificar tu identidad.</li>
                <li>Cambiar de pestaña, usar el portapapeles o salir del modo pantalla completa puede resultar en penalizaciones.</li>
                <li>La detección de dispositivos móviles, segundas personas u otras irregularidades reducirá tu puntaje.</li>
                <li>Si el puntaje llega a 0, la sesión será bloqueada automáticamente.</li>
                <li>El resultado del examen será revisado por el docente.</li>
              </ul>
            </div>

            <label className="mt-4 flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600"
              />
              <span className="text-sm text-gray-700">
                Leí y acepto los términos y condiciones de este examen.
              </span>
            </label>

            {error && (
              <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
            )}

            <button
              type="button"
              onClick={handleAcceptTerms}
              disabled={!termsAccepted || createSession.isPending}
              className="mt-4 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {createSession.isPending ? 'Iniciando sesión...' : 'Continuar'}
            </button>
          </div>
        )}

        {/* ── Paso 2: Screen share ── */}
        {step === 'screen-share' && (
          <div>
            <h2 className="mb-3 font-semibold text-gray-800">Compartir pantalla</h2>
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700">
              <p className="font-medium">Este examen requiere compartir tu pantalla.</p>
              <p className="mt-1">
                Al hacer clic en el botón de abajo, el navegador te pedirá que elijas qué pantalla
                o ventana compartir. Seleccioná tu pantalla completa para continuar.
              </p>
            </div>

            {error && (
              <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
            )}

            <button
              type="button"
              onClick={handleRequestScreenShare}
              className="mt-4 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Compartir pantalla
            </button>
          </div>
        )}

        {/* ── Paso 3: Verificación de identidad ── */}
        {step === 'verify-identity' && (
          <div>
            <h2 className="mb-1 font-semibold text-gray-800">Verificación de identidad</h2>
            <p className="mb-4 text-sm text-gray-500">
              Sacate una foto mirando directo a la cámara para confirmar tu identidad.
            </p>

            <PhotoCapture onCapture={(_blob, file) => setCapturedPhoto(file)} />

            {error && (
              <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
            )}

            <button
              type="button"
              onClick={handleVerifyIdentity}
              disabled={!capturedPhoto || verifyIdentity.isPending || verifyRetries >= MAX_VERIFY_RETRIES}
              className="mt-4 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {verifyIdentity.isPending ? 'Verificando...' : 'Verificar identidad'}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => navigate('/exams')}
          className="mt-3 w-full rounded-md px-4 py-2 text-sm text-gray-500 hover:text-gray-700"
        >
          Cancelar y volver
        </button>
      </div>
    </div>
  )
}


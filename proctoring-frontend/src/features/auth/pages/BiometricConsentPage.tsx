import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/useAuth'

export function BiometricConsentPage() {
  const navigate = useNavigate()
  const { acceptBiometricConsent } = useAuth()
  const [accepted, setAccepted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!accepted) return

    setLoading(true)
    setError(null)
    try {
      await acceptBiometricConsent()
      navigate('/upload-photo', { replace: true })
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } }
      setError(axiosErr.response?.data?.detail ?? 'Error al registrar el consentimiento')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-lg rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">Consentimiento biométrico</h1>
        <p className="mt-1 text-sm text-gray-500">Paso 1 de 2 — Antes de rendir exámenes</p>

        <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <p className="font-semibold">Tratamiento de datos biométricos</p>
          <p className="mt-2">
            De conformidad con la <strong>Ley 25.326</strong> de Protección de Datos Personales
            (Argentina), te informamos que este sistema recopila y procesa datos biométricos
            (imagen facial y embeddings derivados) con el exclusivo fin de verificar tu
            identidad durante la realización de exámenes académicos.
          </p>
          <ul className="mt-3 list-inside list-disc space-y-1">
            <li>Tus datos no serán compartidos con terceros.</li>
            <li>Podés revocar este consentimiento en cualquier momento.</li>
            <li>Los datos serán eliminados al finalizar tu vínculo académico.</li>
            <li>Tenés derecho de acceso, rectificación y supresión de tus datos.</li>
          </ul>
          <p className="mt-3">
            Al continuar, autorizás la captura de tu imagen y el procesamiento de datos
            biométricos para la verificación de identidad en exámenes.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600"
            />
            <span className="text-sm text-gray-700">
              Leí y acepto el tratamiento de mis datos biométricos para la verificación de
              identidad durante exámenes.
            </span>
          </label>

          {error && (
            <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}

          <button
            type="submit"
            disabled={!accepted || loading}
            className="mt-4 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Guardando...' : 'Aceptar y continuar'}
          </button>
        </form>
      </div>
    </div>
  )
}


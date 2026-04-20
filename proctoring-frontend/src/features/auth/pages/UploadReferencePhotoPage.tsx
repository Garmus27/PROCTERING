import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PhotoCapture } from '@/shared/components/PhotoCapture'
import { useAuth } from '@/features/auth/hooks/useAuth'

const MAX_RETRIES = 3

export function UploadReferencePhotoPage() {
  const navigate = useNavigate()
  const { uploadReferencePhoto } = useAuth()
  const [capturedFile, setCapturedFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retries, setRetries] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleCapture = (_blob: Blob, file: File) => {
    setCapturedFile(file)
    setError(null)
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setCapturedFile(file)
      setError(null)
    }
  }

  const handleSubmit = async () => {
    if (!capturedFile) return

    setLoading(true)
    setError(null)
    try {
      await uploadReferencePhoto(capturedFile)
      navigate('/exams', { replace: true })
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } }
      const msg = axiosErr.response?.data?.detail ?? 'Error al subir la foto'
      setError(msg)
      setRetries((r) => r + 1)
      setCapturedFile(null)
    } finally {
      setLoading(false)
    }
  }

  const attemptsLeft = MAX_RETRIES - retries

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-lg rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">Foto de referencia</h1>
        <p className="mt-1 text-sm text-gray-500">Paso 2 de 2 — Esta foto se usará para verificar tu identidad</p>

        <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
          Asegurate de estar en un lugar iluminado y mirando directamente a la cámara.
          Tu rostro debe estar visible y sin obstrucciones.
        </div>

        <div className="mt-6">
          <PhotoCapture onCapture={handleCapture} />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <span className="text-sm text-gray-500">o</span>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50"
          >
            Subir archivo
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileInput}
            className="hidden"
          />
        </div>

        {error && (
          <div className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
            <p className="font-medium">{error}</p>
            {retries >= MAX_RETRIES ? (
              <p className="mt-1">Superaste el límite de intentos. Contactá al soporte.</p>
            ) : (
              <p className="mt-1">Te quedan {attemptsLeft} intento{attemptsLeft !== 1 ? 's' : ''}.</p>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={!capturedFile || loading || retries >= MAX_RETRIES}
          className="mt-6 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'Subiendo...' : 'Guardar foto de referencia'}
        </button>
      </div>
    </div>
  )
}


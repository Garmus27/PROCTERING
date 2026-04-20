import { useEffect, useState } from 'react'
import { useCamera } from '@/shared/hooks/useCamera'
import { cn } from '@/lib/utils'

interface PhotoCaptureProps {
  onCapture: (blob: Blob, file: File) => void
  className?: string
}

export function PhotoCapture({ onCapture, className }: PhotoCaptureProps) {
  const { stream, videoRef, isReady, error, captureFrame } = useCamera()
  const [preview, setPreview] = useState<string | null>(null)

  // Adjuntar stream al elemento <video>
  useEffect(() => {
    const video = videoRef.current
    if (video && stream) {
      video.srcObject = stream
    }
  }, [stream, videoRef])

  const handleCapture = async () => {
    try {
      const blob = await captureFrame()
      const url = URL.createObjectURL(blob)
      setPreview(url)
      const file = new File([blob], `photo_${Date.now()}.jpg`, { type: 'image/jpeg' })
      onCapture(blob, file)
    } catch (err) {
      console.error('Error al capturar foto:', err)
    }
  }

  const handleRetry = () => {
    if (preview) {
      URL.revokeObjectURL(preview)
      setPreview(null)
    }
  }

  if (error) {
    return (
      <div className={cn('rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700', className)}>
        <p className="font-medium">No se pudo acceder a la cámara</p>
        <p className="mt-1 text-red-600">{error}</p>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col items-center gap-4', className)}>
      {preview ? (
        <>
          <img
            src={preview}
            alt="Foto capturada"
            className="h-64 w-80 rounded-lg object-cover shadow-md"
          />
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Repetir foto
          </button>
        </>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-lg shadow-md">
            {!isReady && (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                <span className="text-sm text-gray-500">Iniciando cámara...</span>
              </div>
            )}
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="h-64 w-80 object-cover"
            />
          </div>
          <button
            type="button"
            onClick={handleCapture}
            disabled={!isReady}
            className="rounded-md bg-blue-600 px-6 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Capturar foto
          </button>
        </>
      )}
    </div>
  )
}

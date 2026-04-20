import { useState, useEffect, useRef, useCallback } from 'react'

export interface UseCameraReturn {
  stream: MediaStream | null
  videoRef: React.RefObject<HTMLVideoElement | null>
  isReady: boolean
  error: string | null
  captureFrame: () => Promise<Blob>
  stop: () => void
}

export function useCamera(): UseCameraReturn {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    let currentStream: MediaStream | null = null

    navigator.mediaDevices
      .getUserMedia({ video: { width: 640, height: 480 }, audio: false })
      .then((s) => {
        currentStream = s
        setStream(s)
        setIsReady(true)
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Error al acceder a la cámara'
        setError(msg)
      })

    return () => {
      currentStream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const captureFrame = useCallback((): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const video = videoRef.current
      if (!video) {
        reject(new Error('Video no disponible'))
        return
      }

      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 480

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvas context no disponible'))
        return
      }

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob)
          else reject(new Error('Error al capturar imagen'))
        },
        'image/jpeg',
        0.92
      )
    })
  }, [])

  const stop = useCallback(() => {
    stream?.getTracks().forEach((t) => t.stop())
    setStream(null)
    setIsReady(false)
  }, [stream])

  return { stream, videoRef, isReady, error, captureFrame, stop }
}


import { useState, useEffect, useRef, useCallback } from 'react'
import { proctoringApi } from '@/shared/api/proctoring.api'

function randomInterval(min = 60_000, max = 90_000) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function captureStreamFrame(stream: MediaStream): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.srcObject = stream
    video.muted = true

    video.onloadedmetadata = () => {
      video.play().then(() => {
        const canvas = document.createElement('canvas')
        canvas.width = video.videoWidth || 1280
        canvas.height = video.videoHeight || 720
        const ctx = canvas.getContext('2d')
        if (!ctx) { reject(new Error('Canvas ctx')); return }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        canvas.toBlob(
          (blob) => { blob ? resolve(blob) : reject(new Error('Blob null')) },
          'image/jpeg',
          0.8
        )
      }).catch(reject)
    }
    video.onerror = reject
  })
}

export function useScreenShare(sessionId: number | null) {
  const [isActive, setIsActive] = useState(false)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const sessionIdRef = useRef(sessionId)

  useEffect(() => { sessionIdRef.current = sessionId }, [sessionId])

  const captureAndUpload = useCallback(async (currentStream: MediaStream) => {
    const id = sessionIdRef.current
    if (!id) return
    try {
      const blob = await captureStreamFrame(currentStream)
      await proctoringApi.uploadScreenSnapshot(id, blob)
    } catch {
      // silenciar
    }
  }, [])

  const startScreenShare = useCallback(async () => {
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })

      // Si el usuario cierra el screen share, notificar al backend
      s.getVideoTracks()[0]?.addEventListener('ended', () => {
        setIsActive(false)
        setStream(null)
        const id = sessionIdRef.current
        if (id) {
          proctoringApi.sendBrowserEvent({
            session_id: id,
            event_type: 'SCREEN_SHARE_DISABLED',
            timestamp: new Date().toISOString(),
          }).catch(() => {})
        }
      })

      setStream(s)
      setIsActive(true)
      return s
    } catch {
      return null
    }
  }, [])

  const stopScreenShare = useCallback(() => {
    stream?.getTracks().forEach((t) => t.stop())
    setStream(null)
    setIsActive(false)
  }, [stream])

  // Capturas periódicas de pantalla
  useEffect(() => {
    if (!sessionId || !stream || !isActive) return

    let timeoutId: ReturnType<typeof setTimeout>

    const scheduleNext = () => {
      timeoutId = setTimeout(async () => {
        await captureAndUpload(stream)
        scheduleNext()
      }, randomInterval())
    }

    scheduleNext()

    return () => clearTimeout(timeoutId)
  }, [sessionId, stream, isActive, captureAndUpload])

  // Cleanup al desmontar
  useEffect(() => {
    return () => {
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [stream])

  return { isActive, stream, startScreenShare, stopScreenShare }
}

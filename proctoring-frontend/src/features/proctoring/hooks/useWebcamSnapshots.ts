import { useEffect, useRef, useCallback } from 'react'
import { proctoringApi } from '@/shared/api/proctoring.api'
import type { UseCameraReturn } from '@/shared/hooks/useCamera'

// Intervalo aleatorio entre 30 y 90 segundos
function randomInterval(min = 30_000, max = 90_000) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

export function useWebcamSnapshots(
  sessionId: number | null,
  camera: UseCameraReturn
) {
  const sessionIdRef = useRef(sessionId)
  const cameraRef = useRef(camera)

  useEffect(() => { sessionIdRef.current = sessionId }, [sessionId])
  useEffect(() => { cameraRef.current = camera }, [camera])

  const capture = useCallback(async () => {
    const id = sessionIdRef.current
    if (!id || !cameraRef.current.isReady) return
    try {
      const blob = await cameraRef.current.captureFrame()
      await proctoringApi.uploadWebcamSnapshot(id, blob)
    } catch {
      // silenciar — no interrumpir el examen
    }
  }, [])

  // Disparar captura inmediata (para snapshot_request del WS)
  const triggerImmediate = useCallback(() => {
    void capture()
  }, [capture])

  useEffect(() => {
    if (!sessionId) return

    let timeoutId: ReturnType<typeof setTimeout>

    const scheduleNext = () => {
      timeoutId = setTimeout(async () => {
        await capture()
        scheduleNext()
      }, randomInterval())
    }

    scheduleNext()

    return () => clearTimeout(timeoutId)
  }, [sessionId, capture])

  return { triggerImmediate }
}

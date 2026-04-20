import { useEffect, useRef, useCallback } from 'react'
import { useAuthStore } from '@/shared/stores/auth.store'
import { useExamStore } from '@/shared/stores/exam.store'

type WSMessageHandler = (msg: WSServerMessage) => void

export interface WSServerMessage {
  type: string
  data: Record<string, unknown>
}

const BACKOFF_MS = [500, 1000, 2000, 4000, 8000, 16000, 30000]

export function useWebSocket(
  sessionId: number | null,
  onMessage: WSMessageHandler
) {
  const token = useAuthStore((s) => s.token)
  const setWsStatus = useExamStore((s) => s.setWsStatus)

  const wsRef = useRef<WebSocket | null>(null)
  const attemptsRef = useRef(0)
  const unmountedRef = useRef(false)
  const onMessageRef = useRef(onMessage)

  // Mantener la referencia al handler actualizada sin recrear el efecto
  useEffect(() => {
    onMessageRef.current = onMessage
  })

  const connect = useCallback(() => {
    if (!sessionId || !token || unmountedRef.current) return

    const wsUrl = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/api/v1/ws/session/${sessionId}?token=${encodeURIComponent(token)}`

    setWsStatus('reconnecting')
    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onopen = () => {
      attemptsRef.current = 0
      setWsStatus('connected')
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as WSServerMessage
        onMessageRef.current(msg)
      } catch {
        // mensaje malformado — ignorar
      }
    }

    ws.onclose = (event) => {
      if (unmountedRef.current) return
      setWsStatus('disconnected')

      // No reconectar en cierres intencionales (4001 auth, 4003 estado, 4004 no encontrado)
      if (event.code >= 4001 && event.code <= 4004) return

      const delay = BACKOFF_MS[Math.min(attemptsRef.current, BACKOFF_MS.length - 1)]
      attemptsRef.current++
      setWsStatus('reconnecting')
      setTimeout(connect, delay)
    }

    ws.onerror = () => {
      ws.close()
    }
  }, [sessionId, token, setWsStatus])

  useEffect(() => {
    unmountedRef.current = false
    connect()

    return () => {
      unmountedRef.current = true
      wsRef.current?.close(1000, 'Component unmounted')
      wsRef.current = null
    }
  }, [connect])

  const send = useCallback((msg: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg))
    }
  }, [])

  return { send }
}

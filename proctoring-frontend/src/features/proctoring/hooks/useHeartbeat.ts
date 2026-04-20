import { useEffect, useRef } from 'react'

const HEARTBEAT_INTERVAL_MS = 15_000

export function useHeartbeat(
  send: (msg: Record<string, unknown>) => void,
  sessionId: number | null
) {
  const sendRef = useRef(send)

  useEffect(() => {
    sendRef.current = send
  })

  useEffect(() => {
    if (!sessionId) return

    const id = setInterval(() => {
      sendRef.current({
        type: 'heartbeat',
        timestamp: new Date().toISOString(),
      })
    }, HEARTBEAT_INTERVAL_MS)

    return () => clearInterval(id)
  }, [sessionId])
}

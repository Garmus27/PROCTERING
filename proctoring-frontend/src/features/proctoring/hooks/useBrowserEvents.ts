import { useEffect, useRef } from 'react'
import { proctoringApi } from '@/shared/api/proctoring.api'
import type { EventType } from '@/features/proctoring/types'

export function useBrowserEvents(sessionId: number | null) {
  const sessionIdRef = useRef(sessionId)

  useEffect(() => {
    sessionIdRef.current = sessionId
  })

  useEffect(() => {
    if (!sessionId) return

    const sendEvent = (event_type: EventType, metadata?: Record<string, unknown>) => {
      const id = sessionIdRef.current
      if (!id) return
      proctoringApi.sendBrowserEvent({
        session_id: id,
        event_type,
        metadata,
        timestamp: new Date().toISOString(),
      }).catch(() => {
        // silenciar errores de red — el evento se pierde pero no interrumpe
      })
    }

    // Cambio de pestaña / ventana al fondo
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        sendEvent('TAB_CHANGE')
      }
    }

    const onBlur = () => sendEvent('TAB_CHANGE')

    // Uso del portapapeles
    const onCopy = () => sendEvent('COPY_PASTE_USED', { action: 'copy' })
    const onPaste = () => sendEvent('COPY_PASTE_USED', { action: 'paste' })

    // Resize con debounce de 500ms
    let resizeTimer: ReturnType<typeof setTimeout>
    const onResize = () => {
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => sendEvent('WINDOW_RESIZE'), 500)
    }

    // Salida de pantalla completa
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        sendEvent('FULLSCREEN_EXIT')
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('blur', onBlur)
    document.addEventListener('copy', onCopy)
    document.addEventListener('paste', onPaste)
    window.addEventListener('resize', onResize)
    document.addEventListener('fullscreenchange', onFullscreenChange)

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('copy', onCopy)
      document.removeEventListener('paste', onPaste)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      clearTimeout(resizeTimer)
    }
  }, [sessionId])
}

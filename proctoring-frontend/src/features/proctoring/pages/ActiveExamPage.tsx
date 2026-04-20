import { useCallback, useState } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useExamStore } from '@/shared/stores/exam.store'
import { useCamera } from '@/shared/hooks/useCamera'
import { useWebSocket, type WSServerMessage } from '@/features/proctoring/hooks/useWebSocket'
import { useHeartbeat } from '@/features/proctoring/hooks/useHeartbeat'
import { useBrowserEvents } from '@/features/proctoring/hooks/useBrowserEvents'
import { useWebcamSnapshots } from '@/features/proctoring/hooks/useWebcamSnapshots'
import { useScreenShare } from '@/features/proctoring/hooks/useScreenShare'
import { useFinishSession } from '@/features/exam/hooks/useSession'
import { ScoreIndicator } from '@/features/proctoring/components/ScoreIndicator'
import { CameraFeed } from '@/features/proctoring/components/CameraFeed'
import { ScreenShareBadge } from '@/features/proctoring/components/ScreenShareBadge'
import { BlockedModal } from '@/features/proctoring/components/BlockedModal'
import { PausedAlert } from '@/features/proctoring/components/PausedAlert'

export function ActiveExamPage() {
  const { sessionId: sessionIdParam } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const sessionId = Number(sessionIdParam) || null

  const setScore = useExamStore((s) => s.setScore)
  const setExamStatus = useExamStore((s) => s.setExamStatus)
  const examStatus = useExamStore((s) => s.examStatus)
  const resetExam = useExamStore((s) => s.reset)

  const [blockedReason, setBlockedReason] = useState<string | null>(null)
  const [finishing, setFinishing] = useState(false)

  const finishSession = useFinishSession()
  const camera = useCamera()
  const { isActive: screenShareActive, startScreenShare, stopScreenShare } = useScreenShare(sessionId)

  // Estado inicial del screen share — si venimos de PreExamSetupPage con screen share activo
  const locationState = location.state as { hasScreenShare?: boolean } | null

  // Auto-iniciar screen share si el examen lo requiere (el stream del PreExamSetup se pierde al navegar)
  const screenShareInitiated = useRef(false)
  useEffect(() => {
    if (locationState?.hasScreenShare && !screenShareActive && !screenShareInitiated.current) {
      screenShareInitiated.current = true
      void startScreenShare()
    }
  }, [locationState?.hasScreenShare, screenShareActive, startScreenShare])

  // Manejar mensajes del WebSocket
  const handleWsMessage = useCallback((msg: WSServerMessage) => {
    switch (msg.type) {
      case 'pong':
      case 'score_update': {
        const data = msg.data as { score?: number }
        if (typeof data.score === 'number') setScore(data.score)
        break
      }
      case 'session_paused': {
        setExamStatus('PAUSED')
        break
      }
      case 'session_resumed': {
        setExamStatus('ACTIVE')
        break
      }
      case 'session_blocked': {
        const data = msg.data as { reason?: string; score?: number }
        if (typeof data.score === 'number') setScore(data.score)
        setExamStatus('BLOCKED')
        setBlockedReason(data.reason ?? 'Se detectó una irregularidad grave.')
        stopScreenShare()
        camera.stop()
        break
      }
      case 'snapshot_request': {
        // El servidor pide una captura inmediata — se delega al hook
        break
      }
    }
  }, [setScore, setExamStatus, stopScreenShare, camera])

  const { triggerImmediate } = useWebcamSnapshots(sessionId, camera)

  // Enriquecer el handler con triggerImmediate para snapshot_request
  const handleWsMessageFull = useCallback((msg: WSServerMessage) => {
    handleWsMessage(msg)
    if (msg.type === 'snapshot_request') {
      triggerImmediate()
    }
  }, [handleWsMessage, triggerImmediate])

  const { send } = useWebSocket(sessionId, handleWsMessageFull)
  useHeartbeat(send, sessionId)
  useBrowserEvents(sessionId)

  const handleFinish = async () => {
    if (!sessionId || finishing) return
    setFinishing(true)
    try {
      await finishSession.mutateAsync(sessionId)
      stopScreenShare()
      camera.stop()
      resetExam()
      navigate(`/exam/${sessionId}/report`, { replace: true })
    } catch {
      setFinishing(false)
    }
  }

  // Si la sesión llegó bloqueada desde el backend antes de cargar
  const isBlocked = examStatus === 'BLOCKED' || blockedReason !== null

  return (
    <div className="relative min-h-screen bg-gray-100">
      <PausedAlert />

      {isBlocked && blockedReason && <BlockedModal reason={blockedReason} />}

      {/* Overlay de controles — esquina superior derecha */}
      <div className="fixed right-4 top-4 z-30 flex flex-col items-end gap-2">
        <div className="flex items-end gap-2">
          <CameraFeed camera={camera} />
          <ScoreIndicator />
        </div>
        {locationState?.hasScreenShare && (
          <ScreenShareBadge isActive={screenShareActive} />
        )}
      </div>

      {/* Área principal del examen */}
      <div className="flex min-h-screen flex-col">
        <header className="border-b border-gray-200 bg-white px-6 py-3 shadow-sm">
          <div className="mx-auto flex max-w-5xl items-center justify-between">
            <div>
              <h1 className="font-semibold text-gray-900">Examen en curso</h1>
              <p className="text-xs text-gray-500">Sesión #{sessionId}</p>
            </div>
            <button
              type="button"
              onClick={handleFinish}
              disabled={finishing || isBlocked}
              className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {finishing ? 'Finalizando...' : 'Finalizar examen'}
            </button>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center p-8">
          <div className="max-w-2xl rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
            <p className="text-lg font-medium text-gray-700">Área de contenido del examen</p>
            <p className="mt-2 text-sm text-gray-400">
              El contenido real del examen se integrará aquí en fases posteriores.
            </p>
            <p className="mt-4 text-xs text-gray-300">
              Supervisión activa. Cualquier irregularidad será registrada.
            </p>
          </div>
        </main>
      </div>
    </div>
  )
}


import { useExamStore } from '@/shared/stores/exam.store'

export function PausedAlert() {
  const wsStatus = useExamStore((s) => s.wsStatus)
  const examStatus = useExamStore((s) => s.examStatus)

  const isPaused = examStatus === 'PAUSED'
  const isReconnecting = wsStatus === 'reconnecting'

  if (!isPaused && !isReconnecting) return null

  return (
    <div className="fixed left-0 right-0 top-0 z-40 flex items-center justify-center bg-yellow-500 px-4 py-2 text-sm font-medium text-yellow-900 shadow-md">
      <span className="mr-2 animate-spin">⟳</span>
      {isPaused
        ? 'Sesión pausada. Reconectando...'
        : 'Reconectando con el servidor...'}
    </div>
  )
}

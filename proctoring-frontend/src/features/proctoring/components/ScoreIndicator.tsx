import { useExamStore } from '@/shared/stores/exam.store'
import { cn } from '@/lib/utils'

export function ScoreIndicator() {
  const score = useExamStore((s) => s.score)

  const color =
    score >= 70
      ? 'text-green-600'
      : score >= 31
      ? 'text-yellow-500'
      : 'text-red-600'

  const barColor =
    score >= 70 ? 'bg-green-500' : score >= 31 ? 'bg-yellow-500' : 'bg-red-500'

  const label =
    score >= 70 ? 'Normal' : score >= 31 ? 'Bajo' : 'Crítico'

  return (
    <div className="flex flex-col items-center gap-1 rounded-lg bg-white/90 px-3 py-2 shadow backdrop-blur-sm">
      <span className="text-xs font-medium text-gray-500">Puntaje</span>
      <span className={cn('text-2xl font-bold tabular-nums leading-none', color)}>
        {score}
      </span>
      <div className="h-1.5 w-16 rounded-full bg-gray-200">
        <div
          className={cn('h-1.5 rounded-full transition-all duration-500', barColor)}
          style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
        />
      </div>
      <span className={cn('text-xs font-medium', color)}>{label}</span>
    </div>
  )
}

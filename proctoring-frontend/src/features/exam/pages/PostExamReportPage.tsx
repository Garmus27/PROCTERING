import { useNavigate, useParams } from 'react-router-dom'
import { useSessionReport } from '@/features/exam/hooks/useSession'
import { cn } from '@/lib/utils'
import type { ProctoringLogOut } from '@/shared/api/session.api'
import type { Severity } from '@/features/proctoring/types'

const SEVERITY_COLORS: Record<Severity, string> = {
  HIGH: 'bg-red-100 text-red-700 border-red-200',
  MEDIUM: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  LOW: 'bg-blue-100 text-blue-700 border-blue-200',
  INFO: 'bg-gray-100 text-gray-600 border-gray-200',
}

const SEVERITY_LABELS: Record<Severity, string> = {
  HIGH: 'Alta',
  MEDIUM: 'Media',
  LOW: 'Baja',
  INFO: 'Info',
}

function ScoreGauge({ score }: { score: number }) {
  const color = score >= 70 ? 'text-green-600' : score >= 31 ? 'text-yellow-600' : 'text-red-600'
  const barColor = score >= 70 ? 'bg-green-500' : score >= 31 ? 'bg-yellow-500' : 'bg-red-500'

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 text-center">
      <p className="text-sm text-gray-500">Puntaje final</p>
      <p className={cn('text-6xl font-bold tabular-nums mt-2', color)}>{score}</p>
      <div className="mt-3 h-2 w-full rounded-full bg-gray-100">
        <div
          className={cn('h-2 rounded-full transition-all', barColor)}
          style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
        />
      </div>
    </div>
  )
}

function EventRow({ log }: { log: ProctoringLogOut }) {
  const severity = log.severity as Severity
  return (
    <div className={cn('flex items-start gap-3 rounded-lg border p-3 text-sm', SEVERITY_COLORS[severity])}>
      <span className="shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold">
        {SEVERITY_LABELS[severity]}
      </span>
      <div className="flex-1 min-w-0">
        <p className="font-medium">{log.event_type.replace(/_/g, ' ')}</p>
        {log.description && <p className="mt-0.5 text-xs opacity-80">{log.description}</p>}
      </div>
      <div className="shrink-0 text-right text-xs">
        <p>{new Date(log.occurred_at).toLocaleTimeString('es-AR')}</p>
        {log.points_deducted > 0 && (
          <p className="font-semibold">−{log.points_deducted} pts</p>
        )}
      </div>
    </div>
  )
}

export function PostExamReportPage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const { data: report, isLoading, isError } = useSessionReport(Number(sessionId) || null)

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Generando reporte...</p>
      </div>
    )
  }

  if (isError || !report) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="text-red-600">No se pudo cargar el reporte.</p>
          <button
            type="button"
            onClick={() => navigate('/exams')}
            className="mt-3 text-sm text-blue-600 hover:underline"
          >
            Volver a exámenes
          </button>
        </div>
      </div>
    )
  }

  const highLogs = report.logs.filter((l) => l.severity === 'HIGH')
  const mediumLogs = report.logs.filter((l) => l.severity === 'MEDIUM')
  const lowLogs = report.logs.filter((l) => l.severity === 'LOW')

  const duration =
    report.start_time && report.end_time
      ? Math.round(
          (new Date(report.end_time).getTime() - new Date(report.start_time).getTime()) / 60_000
        )
      : null

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900">Reporte de examen</h1>
          <button
            type="button"
            onClick={() => navigate('/exams')}
            className="text-sm text-blue-600 hover:underline"
          >
            Volver a exámenes
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-6 py-8">
        {/* Info del examen */}
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="font-semibold text-gray-900">{report.exam_title}</h2>
          <p className="mt-0.5 text-sm text-gray-500">{report.student_name}</p>
          <div className="mt-3 grid grid-cols-3 gap-3 text-center text-sm">
            <div className="rounded-lg bg-gray-50 p-2">
              <p className="text-xs text-gray-400">Estado</p>
              <p className="font-medium text-gray-700">{report.status}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-2">
              <p className="text-xs text-gray-400">Duración</p>
              <p className="font-medium text-gray-700">{duration !== null ? `${duration} min` : '—'}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-2">
              <p className="text-xs text-gray-400">Incidentes</p>
              <p className="font-medium text-gray-700">{report.total_incidents}</p>
            </div>
          </div>
        </div>

        {/* Score */}
        <ScoreGauge score={report.confidence_score} />

        {/* Resumen de incidentes */}
        {report.total_incidents > 0 && (
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <h3 className="mb-3 font-semibold text-gray-800">Incidentes registrados</h3>
            <div className="flex gap-3 text-sm mb-4">
              <span className="rounded bg-red-50 px-2 py-1 text-red-700">{report.high_severity_count} alta</span>
              <span className="rounded bg-yellow-50 px-2 py-1 text-yellow-700">{report.medium_severity_count} media</span>
              <span className="rounded bg-blue-50 px-2 py-1 text-blue-700">{report.low_severity_count} baja</span>
            </div>

            <div className="space-y-2">
              {highLogs.map((log) => <EventRow key={log.id} log={log} />)}
              {mediumLogs.map((log) => <EventRow key={log.id} log={log} />)}
              {lowLogs.map((log) => <EventRow key={log.id} log={log} />)}
            </div>
          </div>
        )}

        {report.total_incidents === 0 && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-6 text-center">
            <p className="font-medium text-green-700">Sin incidentes registrados</p>
            <p className="mt-1 text-sm text-green-600">Examen completado sin irregularidades.</p>
          </div>
        )}
      </main>
    </div>
  )
}


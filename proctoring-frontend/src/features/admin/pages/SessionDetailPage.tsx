import { Link, useParams } from 'react-router-dom'
import { useAdminSessionDetail } from '@/features/admin/hooks/useAdminSessions'
import { cn } from '@/lib/utils'
import type { Severity } from '@/features/proctoring/types'

const SEVERITY_STYLE: Record<Severity, string> = {
  HIGH:   'bg-red-100 text-red-700',
  MEDIUM: 'bg-yellow-100 text-yellow-700',
  LOW:    'bg-blue-100 text-blue-700',
  INFO:   'bg-gray-100 text-gray-600',
}

const SCORE_COLOR = (s: number) =>
  s >= 70 ? 'text-green-600' : s >= 31 ? 'text-yellow-600' : 'text-red-600'

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
}

export function SessionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const sessionId = id ? Number(id) : null
  const { data, isLoading, isError } = useAdminSessionDetail(sessionId)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white px-6 py-4 shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <Link to="/admin/sessions" className="text-sm text-gray-500 hover:text-gray-900">
            ← Sesiones
          </Link>
          <h1 className="text-xl font-bold text-gray-900">
            Detalle de sesión {sessionId ? `#${sessionId}` : ''}
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-6 space-y-6">
        {isLoading && (
          <div className="py-12 text-center text-gray-500">Cargando…</div>
        )}
        {isError && (
          <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">
            Error al cargar la sesión.
          </div>
        )}

        {data && (
          <>
            {/* Resumen */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                <Stat label="Alumno" value={data.student_name} />
                <Stat label="Examen" value={data.exam_title} />
                <Stat label="Estado" value={data.status} />
                <Stat
                  label="Puntaje final"
                  value={String(data.confidence_score)}
                  valueClass={SCORE_COLOR(data.confidence_score)}
                />
                <Stat label="Inicio" value={formatDate(data.start_time)} />
                <Stat label="Fin" value={formatDate(data.end_time)} />
                <Stat label="Incidentes totales" value={String(data.total_incidents)} />
                <div className="flex gap-3">
                  <BadgeCount label="Alto" count={data.high_severity_count} color="text-red-600" />
                  <BadgeCount label="Medio" count={data.medium_severity_count} color="text-yellow-600" />
                  <BadgeCount label="Bajo" count={data.low_severity_count} color="text-blue-600" />
                </div>
              </div>
            </div>

            {/* Log de incidentes */}
            <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
              <div className="border-b border-gray-100 px-6 py-3">
                <h2 className="font-semibold text-gray-800">Log de incidentes</h2>
              </div>

              {data.logs.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-400">Sin incidentes registrados.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-4 py-3">Hora</th>
                      <th className="px-4 py-3">Evento</th>
                      <th className="px-4 py-3">Severidad</th>
                      <th className="px-4 py-3">Puntos</th>
                      <th className="px-4 py-3">Score</th>
                      <th className="px-4 py-3">Descripción</th>
                      <th className="px-4 py-3">Evidencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.logs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="px-4 py-2 text-gray-400 text-xs whitespace-nowrap">
                          {formatDate(log.occurred_at)}
                        </td>
                        <td className="px-4 py-2 font-mono text-xs text-gray-700">
                          {log.event_type}
                        </td>
                        <td className="px-4 py-2">
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-xs font-medium',
                              SEVERITY_STYLE[log.severity as Severity] ?? 'bg-gray-100 text-gray-600'
                            )}
                          >
                            {log.severity}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-red-600 font-medium tabular-nums">
                          {log.points_deducted > 0 ? `-${log.points_deducted}` : '0'}
                        </td>
                        <td className={cn('px-4 py-2 font-bold tabular-nums', SCORE_COLOR(log.score_after ?? 100))}>
                          {log.score_after ?? '—'}
                        </td>
                        <td className="px-4 py-2 text-gray-600 max-w-xs truncate">
                          {log.description ?? '—'}
                        </td>
                        <td className="px-4 py-2">
                          {log.evidence_url ? (
                            <a
                              href={log.evidence_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline text-xs"
                              onClick={(e) => e.stopPropagation()}
                            >
                              Ver →
                            </a>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function Stat({
  label,
  value,
  valueClass,
}: {
  label: string
  value: string
  valueClass?: string
}) {
  return (
    <div>
      <p className="text-xs text-gray-400">{label}</p>
      <p className={cn('mt-0.5 font-semibold text-gray-900', valueClass)}>{value}</p>
    </div>
  )
}

function BadgeCount({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div className="text-center">
      <p className={cn('text-lg font-bold tabular-nums', color)}>{count}</p>
      <p className="text-xs text-gray-400">{label}</p>
    </div>
  )
}

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAdminSessions } from '@/features/admin/hooks/useAdminSessions'
import { useAdminExams } from '@/features/admin/hooks/useAdminExams'
import { cn } from '@/lib/utils'
const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending:   { label: 'Pendiente',  color: 'bg-gray-100 text-gray-700' },
  active:    { label: 'Activa',     color: 'bg-green-100 text-green-700' },
  paused:    { label: 'Pausada',    color: 'bg-yellow-100 text-yellow-700' },
  blocked:   { label: 'Bloqueada',  color: 'bg-red-100 text-red-700' },
  finished:  { label: 'Finalizada', color: 'bg-blue-100 text-blue-700' },
  abandoned: { label: 'Abandonada', color: 'bg-orange-100 text-orange-700' },
}

const SCORE_COLOR = (s: number) =>
  s >= 70 ? 'text-green-600' : s >= 31 ? 'text-yellow-600' : 'text-red-600'

function formatDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export function AdminSessionsPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [examFilter, setExamFilter] = useState<number | undefined>()

  const { data, isLoading, isError } = useAdminSessions({
    page,
    pageSize: 20,
    status: statusFilter || undefined,
    examId: examFilter,
  })

  const { data: exams } = useAdminExams(true)

  const handleFilterChange = () => setPage(1)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white px-6 py-4 shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/admin" className="text-sm text-gray-500 hover:text-gray-900">
              ← Dashboard
            </Link>
            <h1 className="text-xl font-bold text-gray-900">Sesiones</h1>
          </div>
          <span className="text-sm text-gray-500">
            {data ? `${data.total} sesiones` : '…'}
          </span>
        </div>
      </header>

      {/* Filtros */}
      <div className="border-b border-gray-200 bg-white px-6 py-3">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-3">
          <select
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); handleFilterChange() }}
          >
            <option value="">Todos los estados</option>
            {Object.entries(STATUS_LABELS).map(([val, { label }]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>

          <select
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={examFilter ?? ''}
            onChange={(e) => {
              setExamFilter(e.target.value ? Number(e.target.value) : undefined)
              handleFilterChange()
            }}
          >
            <option value="">Todos los exámenes</option>
            {exams?.map((e) => (
              <option key={e.id} value={e.id}>{e.title}</option>
            ))}
          </select>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-6 py-6">
        {isLoading && (
          <div className="py-12 text-center text-gray-500">Cargando sesiones…</div>
        )}
        {isError && (
          <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">
            Error al cargar las sesiones.
          </div>
        )}

        {data && (
          <>
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Alumno</th>
                    <th className="px-4 py-3">Examen</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Puntaje</th>
                    <th className="px-4 py-3">Identidad</th>
                    <th className="px-4 py-3">Inicio</th>
                    <th className="px-4 py-3">Fin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.items.map((s) => {
                    const statusMeta = STATUS_LABELS[s.status] ?? { label: s.status, color: 'bg-gray-100 text-gray-700' }
                    return (
                      <tr
                        key={s.id}
                        className="cursor-pointer hover:bg-blue-50 transition-colors"
                        onClick={() => navigate(`/admin/sessions/${s.id}`)}
                      >
                        <td className="px-4 py-3 font-mono text-gray-500">{s.id}</td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-900">{s.student_name}</p>
                          <p className="text-xs text-gray-400">{s.student_email}</p>
                        </td>
                        <td className="px-4 py-3 text-gray-700">{s.exam_title}</td>
                        <td className="px-4 py-3">
                          <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', statusMeta.color)}>
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className={cn('px-4 py-3 font-bold tabular-nums', SCORE_COLOR(s.confidence_score))}>
                          {s.confidence_score}
                        </td>
                        <td className="px-4 py-3">
                          {s.identity_verified ? (
                            <span className="text-green-600">✓</span>
                          ) : (
                            <span className="text-red-500">✗</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-500">{formatDate(s.start_time)}</td>
                        <td className="px-4 py-3 text-gray-500">{formatDate(s.end_time)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {data.items.length === 0 && (
                <div className="py-12 text-center text-gray-400">
                  No hay sesiones con los filtros seleccionados.
                </div>
              )}
            </div>

            {/* Paginación */}
            {data.pages > 1 && (
              <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
                <span>
                  Página {data.page} de {data.pages} ({data.total} resultados)
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="rounded-md border border-gray-300 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-40"
                  >
                    ← Anterior
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
                    disabled={page === data.pages}
                    className="rounded-md border border-gray-300 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-40"
                  >
                    Siguiente →
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

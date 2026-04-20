import { useNavigate } from 'react-router-dom'
import { useExams } from '@/features/exam/hooks/useExams'
import { useAuthStore } from '@/shared/stores/auth.store'
import { cn } from '@/lib/utils'
import type { ExamOut } from '@/shared/api/session.api'

const RIGOR_LABELS = { low: 'Bajo', medium: 'Medio', high: 'Alto' }
const RIGOR_COLORS = {
  low: 'bg-green-100 text-green-700',
  medium: 'bg-yellow-100 text-yellow-700',
  high: 'bg-red-100 text-red-700',
}

function isExamAvailable(exam: ExamOut): boolean {
  const now = Date.now()
  if (exam.available_from && new Date(exam.available_from).getTime() > now) return false
  if (exam.available_until && new Date(exam.available_until).getTime() < now) return false
  return true
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ExamListPage() {
  const navigate = useNavigate()
  const student = useAuthStore((s) => s.student)
  const { data: exams, isLoading, isError } = useExams()

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Cargando exámenes...</p>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-red-600">Error al cargar los exámenes. Recargá la página.</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900">PROCTERING</h1>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-600">{student?.full_name}</span>
            {student?.is_admin && (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="rounded-md bg-gray-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-700"
              >
                Panel Admin
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        <h2 className="mb-1 text-2xl font-semibold text-gray-900">Mis exámenes</h2>
        <p className="mb-6 text-sm text-gray-500">
          {exams?.length ?? 0} examen{exams?.length !== 1 ? 'es' : ''} disponible{exams?.length !== 1 ? 's' : ''}
        </p>

        {exams?.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
            <p className="text-gray-500">No hay exámenes disponibles por el momento.</p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {exams?.map((exam) => {
            const available = isExamAvailable(exam)
            return (
              <div
                key={exam.id}
                className={cn(
                  'rounded-xl border bg-white p-5 shadow-sm transition-shadow',
                  available ? 'border-gray-200 hover:shadow-md' : 'border-gray-100 opacity-60'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-gray-900">{exam.title}</h3>
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium',
                      RIGOR_COLORS[exam.rigor_level]
                    )}
                  >
                    Rigor {RIGOR_LABELS[exam.rigor_level]}
                  </span>
                </div>

                {exam.description && (
                  <p className="mt-1.5 text-sm text-gray-500">{exam.description}</p>
                )}

                <div className="mt-3 space-y-1 text-xs text-gray-500">
                  <p>Duración: <span className="font-medium text-gray-700">{exam.duration_minutes} min</span></p>
                  <p>Desde: <span className="font-medium text-gray-700">{formatDateTime(exam.available_from)}</span></p>
                  <p>Hasta: <span className="font-medium text-gray-700">{formatDateTime(exam.available_until)}</span></p>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {exam.require_face_detection && (
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-600">Cámara</span>
                  )}
                  {exam.require_screen_share && (
                    <span className="rounded bg-purple-50 px-2 py-0.5 text-xs text-purple-600">Pantalla</span>
                  )}
                </div>

                <div className="mt-4">
                  {available ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/exams/${exam.id}/setup`)}
                      className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    >
                      Iniciar examen
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full cursor-not-allowed rounded-md bg-gray-100 px-4 py-2 text-sm font-medium text-gray-400"
                    >
                      No disponible
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </main>
    </div>
  )
}


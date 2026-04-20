import { Link } from 'react-router-dom'
import { useAuthStore } from '@/shared/stores/auth.store'
import { useAdminSessions } from '@/features/admin/hooks/useAdminSessions'
import { useAdminExams } from '@/features/admin/hooks/useAdminExams'
import { cn } from '@/lib/utils'

export function AdminDashboardPage() {
  const student = useAuthStore((s) => s.student)
  const { data: sessionsData } = useAdminSessions({ page: 1, pageSize: 1 })
  const { data: exams } = useAdminExams(true)

  const activeExams = exams?.filter((e) => e.is_active).length ?? 0
  const totalSessions = sessionsData?.total ?? 0

  const navItems = [
    {
      label: 'Sesiones',
      description: 'Ver y revisar todas las sesiones de examen',
      href: '/admin/sessions',
      icon: '📋',
      stat: totalSessions,
      statLabel: 'sesiones totales',
    },
    {
      label: 'Exámenes',
      description: 'Crear, editar y administrar exámenes',
      href: '/admin/exams',
      icon: '📝',
      stat: activeExams,
      statLabel: 'exámenes activos',
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white px-6 py-4 shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Panel de Administración</h1>
            <p className="text-sm text-gray-500">Proctoring System</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{student?.full_name}</span>
            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
              Admin
            </span>
            <Link to="/exams" className="text-sm text-gray-500 hover:text-gray-900">
              ← Vista alumno
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <h2 className="mb-6 text-lg font-semibold text-gray-800">
          Bienvenido, {student?.full_name}
        </h2>

        <div className="grid gap-6 sm:grid-cols-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                'group rounded-xl border border-gray-200 bg-white p-6 shadow-sm',
                'hover:border-blue-300 hover:shadow-md transition-all'
              )}
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-2xl">{item.icon}</span>
                  <h3 className="mt-2 text-lg font-semibold text-gray-900 group-hover:text-blue-700">
                    {item.label}
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">{item.description}</p>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-bold tabular-nums text-gray-900">{item.stat}</p>
                  <p className="text-xs text-gray-400">{item.statLabel}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  )
}

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAdminExams, useCreateExam, useUpdateExam, useDeactivateExam } from '@/features/admin/hooks/useAdminExams'
import { cn } from '@/lib/utils'
import type { ExamOut } from '@/shared/api/session.api'

const examSchema = z.object({
  title: z.string().min(3, 'El título debe tener al menos 3 caracteres'),
  description: z.string().optional(),
  duration_minutes: z.coerce.number().min(1).max(480),
  available_from: z.string().optional(),
  available_until: z.string().optional(),
  rigor_level: z.enum(['low', 'medium', 'high']),
  require_face_detection: z.boolean(),
  require_screen_share: z.boolean(),
  block_on_phone_detection: z.boolean(),
  block_on_second_face: z.boolean(),
})

type ExamFormValues = z.infer<typeof examSchema>

const defaultValues: ExamFormValues = {
  title: '',
  description: '',
  duration_minutes: 60,
  available_from: '',
  available_until: '',
  rigor_level: 'high',
  require_face_detection: true,
  require_screen_share: true,
  block_on_phone_detection: true,
  block_on_second_face: true,
}

function toIso(dateLocal: string | undefined) {
  if (!dateLocal) return undefined
  const d = new Date(dateLocal)
  return isNaN(d.getTime()) ? undefined : d.toISOString()
}

export function ExamManagementPage() {
  const [showInactive, setShowInactive] = useState(false)
  const [editing, setEditing] = useState<ExamOut | null>(null)
  const [showForm, setShowForm] = useState(false)

  const { data: exams, isLoading } = useAdminExams(showInactive)
  const createExam = useCreateExam()
  const updateExam = useUpdateExam()
  const deactivateExam = useDeactivateExam()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ExamFormValues, unknown, ExamFormValues>({
    resolver: zodResolver(examSchema) as any, // eslint-disable-line @typescript-eslint/no-explicit-any
    defaultValues,
  })

  const openCreate = () => {
    setEditing(null)
    reset(defaultValues)
    setShowForm(true)
  }

  const openEdit = (exam: ExamOut) => {
    setEditing(exam)
    reset({
      title: exam.title,
      description: exam.description ?? '',
      duration_minutes: exam.duration_minutes,
      available_from: exam.available_from
        ? new Date(exam.available_from).toISOString().slice(0, 16)
        : '',
      available_until: exam.available_until
        ? new Date(exam.available_until).toISOString().slice(0, 16)
        : '',
      rigor_level: exam.rigor_level,
      require_face_detection: exam.require_face_detection,
      require_screen_share: exam.require_screen_share,
      block_on_phone_detection: exam.block_on_phone_detection,
      block_on_second_face: exam.block_on_second_face,
    })
    setShowForm(true)
  }

  const onSubmit = async (values: ExamFormValues) => {
    const payload = {
      ...values,
      description: values.description || null,
      available_from: toIso(values.available_from) ?? null,
      available_until: toIso(values.available_until) ?? null,
    }
    if (editing) {
      await updateExam.mutateAsync({ id: editing.id, data: payload })
    } else {
      await createExam.mutateAsync(payload)
    }
    setShowForm(false)
    setEditing(null)
  }

  const handleDeactivate = async (exam: ExamOut) => {
    if (!confirm(`¿Desactivar el examen "${exam.title}"?`)) return
    await deactivateExam.mutateAsync(exam.id)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white px-6 py-4 shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/admin" className="text-sm text-gray-500 hover:text-gray-900">
              ← Dashboard
            </Link>
            <h1 className="text-xl font-bold text-gray-900">Exámenes</h1>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="rounded"
              />
              Mostrar inactivos
            </label>
            <button
              onClick={openCreate}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              + Nuevo examen
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-6 space-y-4">
        {isLoading && (
          <div className="py-12 text-center text-gray-500">Cargando exámenes…</div>
        )}

        {exams?.map((exam) => (
          <div
            key={exam.id}
            className={cn(
              'rounded-xl border bg-white p-5 shadow-sm',
              exam.is_active ? 'border-gray-200' : 'border-gray-100 opacity-60'
            )}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-gray-900 truncate">{exam.title}</h3>
                  {!exam.is_active && (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                      Inactivo
                    </span>
                  )}
                  <span className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-medium',
                    exam.rigor_level === 'high'
                      ? 'bg-red-100 text-red-700'
                      : exam.rigor_level === 'medium'
                      ? 'bg-yellow-100 text-yellow-700'
                      : 'bg-green-100 text-green-700'
                  )}>
                    {exam.rigor_level}
                  </span>
                </div>
                {exam.description && (
                  <p className="mt-1 text-sm text-gray-500 truncate">{exam.description}</p>
                )}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-400">
                  <span>{exam.duration_minutes} min</span>
                  {exam.available_from && (
                    <span>Desde: {new Date(exam.available_from).toLocaleDateString('es-AR')}</span>
                  )}
                  {exam.available_until && (
                    <span>Hasta: {new Date(exam.available_until).toLocaleDateString('es-AR')}</span>
                  )}
                  {exam.require_face_detection && <span>👤 Cara</span>}
                  {exam.require_screen_share && <span>🖥️ Pantalla</span>}
                  {exam.block_on_phone_detection && <span>📵 Teléfono</span>}
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => openEdit(exam)}
                  className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Editar
                </button>
                {exam.is_active && (
                  <button
                    onClick={() => handleDeactivate(exam)}
                    className="rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
                  >
                    Desactivar
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}

        {exams?.length === 0 && (
          <div className="py-12 text-center text-gray-400">
            No hay exámenes. Creá uno con el botón de arriba.
          </div>
        )}
      </main>

      {/* Modal de creación/edición */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="border-b border-gray-100 px-6 py-4 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">
                {editing ? 'Editar examen' : 'Nuevo examen'}
              </h2>
              <button
                onClick={() => setShowForm(false)}
                className="text-gray-400 hover:text-gray-600 text-xl leading-none"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
              <Field label="Título *" error={errors.title?.message}>
                <input
                  {...register('title')}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </Field>

              <Field label="Descripción">
                <textarea
                  {...register('description')}
                  rows={2}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Duración (min)" error={errors.duration_minutes?.message}>
                  <input
                    type="number"
                    {...register('duration_minutes')}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </Field>

                <Field label="Nivel de rigor">
                  <select
                    {...register('rigor_level')}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="low">Bajo</option>
                    <option value="medium">Medio</option>
                    <option value="high">Alto</option>
                  </select>
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Disponible desde">
                  <input
                    type="datetime-local"
                    {...register('available_from')}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </Field>
                <Field label="Disponible hasta">
                  <input
                    type="datetime-local"
                    {...register('available_until')}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </Field>
              </div>

              <div className="space-y-2 rounded-lg bg-gray-50 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Configuración de monitoreo</p>
                {(
                  [
                    ['require_face_detection', 'Requiere detección facial'],
                    ['require_screen_share', 'Requiere compartir pantalla'],
                    ['block_on_phone_detection', 'Bloquear si se detecta teléfono'],
                    ['block_on_second_face', 'Bloquear si se detecta segunda cara'],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" {...register(field)} className="rounded" />
                    {label}
                  </label>
                ))}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 rounded-md border border-gray-300 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 rounded-md bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSubmitting ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear examen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

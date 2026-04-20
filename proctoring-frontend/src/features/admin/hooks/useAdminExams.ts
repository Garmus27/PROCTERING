import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, type ExamCreate, type ExamUpdate } from '@/shared/api/admin.api'

export function useAdminExams(includeInactive = false) {
  return useQuery({
    queryKey: ['admin', 'exams', { includeInactive }],
    queryFn: () => adminApi.listExams(includeInactive).then((r) => r.data),
  })
}

export function useCreateExam() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: ExamCreate) => adminApi.createExam(data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'exams'] }),
  })
}

export function useUpdateExam() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ExamUpdate }) =>
      adminApi.updateExam(id, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'exams'] }),
  })
}

export function useDeactivateExam() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (examId: number) => adminApi.deactivateExam(examId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'exams'] }),
  })
}

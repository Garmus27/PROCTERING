import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/shared/api/admin.api'

export function useAdminSessions(params: {
  page: number
  pageSize: number
  status?: string
  examId?: number
}) {
  return useQuery({
    queryKey: ['admin', 'sessions', params],
    queryFn: () =>
      adminApi
        .listSessions({
          page: params.page,
          page_size: params.pageSize,
          status: params.status || undefined,
          exam_id: params.examId || undefined,
        })
        .then((r) => r.data),
    placeholderData: (prev) => prev,
  })
}

export function useAdminSessionDetail(sessionId: number | null) {
  return useQuery({
    queryKey: ['admin', 'session', sessionId],
    queryFn: () => adminApi.getSessionDetail(sessionId!).then((r) => r.data),
    enabled: !!sessionId,
  })
}

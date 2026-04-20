import { useQuery } from '@tanstack/react-query'
import { sessionApi } from '@/shared/api/session.api'

export function useExams() {
  return useQuery({
    queryKey: ['exams'],
    queryFn: () => sessionApi.getExams().then((r) => r.data),
    staleTime: 60_000,
  })
}

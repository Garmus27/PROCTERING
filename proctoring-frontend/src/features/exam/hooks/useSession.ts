import { useMutation, useQuery } from '@tanstack/react-query'
import { sessionApi } from '@/shared/api/session.api'

export function useCreateSession() {
  return useMutation({
    mutationFn: ({ examId, termsAccepted }: { examId: number; termsAccepted: boolean }) =>
      sessionApi.createSession(examId, termsAccepted).then((r) => r.data),
  })
}

export function useVerifyIdentity() {
  return useMutation({
    mutationFn: ({ sessionId, photo }: { sessionId: number; photo: File }) =>
      sessionApi.verifyIdentity(sessionId, photo).then((r) => r.data),
  })
}

export function useFinishSession() {
  return useMutation({
    mutationFn: (sessionId: number) =>
      sessionApi.finishSession(sessionId).then((r) => r.data),
  })
}

export function useSessionReport(sessionId: number | null) {
  return useQuery({
    queryKey: ['session-report', sessionId],
    queryFn: () => sessionApi.getReport(sessionId!).then((r) => r.data),
    enabled: sessionId !== null,
  })
}

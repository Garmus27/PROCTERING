import client from '@/shared/api/client'
import type { SessionStatus } from '@/shared/stores/exam.store'
import type { EventType, Severity } from '@/features/proctoring/types'

export interface ExamOut {
  id: number
  title: string
  description: string | null
  duration_minutes: number
  available_from: string | null
  available_until: string | null
  rigor_level: 'low' | 'medium' | 'high'
  require_face_detection: boolean
  require_screen_share: boolean
  block_on_phone_detection: boolean
  block_on_second_face: boolean
  is_active: boolean
}

export interface SessionOut {
  id: number
  student_id: number
  exam_id: number
  status: SessionStatus
  confidence_score: number
  identity_verified: boolean
  start_time: string | null
  end_time: string | null
}

export interface IdentityVerificationResponse {
  verified: boolean
  similarity_score: number
  message: string
  session_id: number | null
}

export interface ProctoringLogOut {
  id: number
  event_type: EventType
  severity: Severity
  evidence_url: string | null
  ai_metadata: Record<string, unknown> | null
  points_deducted: number
  score_after: number | null
  description: string | null
  occurred_at: string
}

export interface SessionReportOut {
  session_id: number
  student_name: string
  exam_title: string
  confidence_score: number
  status: SessionStatus
  start_time: string | null
  end_time: string | null
  total_incidents: number
  high_severity_count: number
  medium_severity_count: number
  low_severity_count: number
  logs: ProctoringLogOut[]
}

export const sessionApi = {
  getExams: () => client.get<ExamOut[]>('/exams'),

  createSession: (examId: number, termsAccepted: boolean) =>
    client.post<SessionOut>('/sessions/create', {
      exam_id: examId,
      terms_accepted: termsAccepted,
    }),

  verifyIdentity: (sessionId: number, photo: File) => {
    const form = new FormData()
    form.append('file', photo)
    return client.post<IdentityVerificationResponse>(
      `/sessions/${sessionId}/verify-identity`,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    )
  },

  finishSession: (sessionId: number) =>
    client.post<SessionOut>(`/sessions/${sessionId}/finish`),

  getReport: (sessionId: number) =>
    client.get<SessionReportOut>(`/sessions/${sessionId}/report`),
}

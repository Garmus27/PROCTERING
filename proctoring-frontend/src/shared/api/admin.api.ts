import client from '@/shared/api/client'
import type { ExamOut, SessionReportOut } from '@/shared/api/session.api'
import type { SessionStatus } from '@/shared/stores/exam.store'

export interface SessionListItem {
  id: number
  student_id: number
  student_name: string
  student_email: string
  exam_id: number
  exam_title: string
  status: SessionStatus
  confidence_score: number
  identity_verified: boolean
  start_time: string | null
  end_time: string | null
  created_at: string
}

export interface PaginatedSessions {
  items: SessionListItem[]
  total: number
  page: number
  page_size: number
  pages: number
}

export interface ExamCreate {
  title: string
  description?: string | null
  duration_minutes?: number
  available_from?: string | null
  available_until?: string | null
  rigor_level?: 'low' | 'medium' | 'high'
  require_face_detection?: boolean
  require_screen_share?: boolean
  block_on_phone_detection?: boolean
  block_on_second_face?: boolean
}

export type ExamUpdate = Partial<ExamCreate & { is_active: boolean }>

export const adminApi = {
  // Sesiones
  listSessions: (params: {
    page?: number
    page_size?: number
    status?: string
    exam_id?: number
  }) =>
    client.get<PaginatedSessions>('/admin/sessions', { params }),

  getSessionDetail: (sessionId: number) =>
    client.get<SessionReportOut>(`/admin/sessions/${sessionId}`),

  // Exámenes
  listExams: (includeInactive = false) =>
    client.get<ExamOut[]>('/admin/exams', {
      params: { include_inactive: includeInactive },
    }),

  createExam: (data: ExamCreate) =>
    client.post<ExamOut>('/admin/exams', data),

  updateExam: (examId: number, data: ExamUpdate) =>
    client.patch<ExamOut>(`/admin/exams/${examId}`, data),

  deactivateExam: (examId: number) =>
    client.delete(`/admin/exams/${examId}`),
}

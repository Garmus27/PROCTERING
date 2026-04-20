import client from '@/shared/api/client'
import type { EventType } from '@/features/proctoring/types'

export interface BrowserEventRequest {
  session_id: number
  event_type: EventType
  metadata?: Record<string, unknown>
  timestamp?: string
}

export interface BrowserEventResponse {
  event_type: EventType
  severity: string
  score_after: number
  session_blocked: boolean
  message: string
}

export interface SnapshotResponse {
  snapshot_id: number
  session_id: number
  analysis_queued: boolean
  message: string
}

export const proctoringApi = {
  sendBrowserEvent: (data: BrowserEventRequest) =>
    client.post<BrowserEventResponse>('/proctoring/browser-event', data),

  uploadWebcamSnapshot: (sessionId: number, blob: Blob) => {
    const form = new FormData()
    form.append('photo', new File([blob], `webcam_${Date.now()}.jpg`, { type: 'image/jpeg' }))
    return client.post<SnapshotResponse>(
      `/proctoring/${sessionId}/snapshot/webcam`,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    )
  },

  uploadScreenSnapshot: (sessionId: number, blob: Blob) => {
    const form = new FormData()
    form.append('screenshot', new File([blob], `screen_${Date.now()}.jpg`, { type: 'image/jpeg' }))
    return client.post<SnapshotResponse>(
      `/proctoring/${sessionId}/snapshot/screen`,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    )
  },

  getCurrentScore: (sessionId: number) =>
    client.get<{ score: number; status: string }>(`/proctoring/${sessionId}/score`),
}

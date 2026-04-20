import { create } from 'zustand'

export type SessionStatus = 'PENDING' | 'ACTIVE' | 'PAUSED' | 'BLOCKED' | 'FINISHED' | 'ABANDONED'
export type WsStatus = 'connected' | 'disconnected' | 'reconnecting'

interface ExamState {
  sessionId: number | null
  score: number
  wsStatus: WsStatus
  examStatus: SessionStatus | null
  setSession: (sessionId: number) => void
  setScore: (score: number) => void
  setWsStatus: (status: WsStatus) => void
  setExamStatus: (status: SessionStatus) => void
  reset: () => void
}

export const useExamStore = create<ExamState>()((set) => ({
  sessionId: null,
  score: 100,
  wsStatus: 'disconnected',
  examStatus: null,
  setSession: (sessionId) => set({ sessionId, score: 100, examStatus: 'ACTIVE' }),
  setScore: (score) => set({ score }),
  setWsStatus: (wsStatus) => set({ wsStatus }),
  setExamStatus: (examStatus) => set({ examStatus }),
  reset: () =>
    set({ sessionId: null, score: 100, wsStatus: 'disconnected', examStatus: null }),
}))

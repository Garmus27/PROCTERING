import { create } from 'zustand'

export interface StudentOut {
  id: number
  email: string
  full_name: string
  reference_photo_url: string | null
  biometric_consent: boolean
  is_admin: boolean
  is_active: boolean
}

interface AuthState {
  token: string | null
  student: StudentOut | null
  setAuth: (token: string, student: StudentOut) => void
  setStudent: (student: StudentOut) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()((set) => ({
  token: null,
  student: null,
  setAuth: (token, student) => set({ token, student }),
  setStudent: (student) => set({ student }),
  logout: () => set({ token: null, student: null }),
}))

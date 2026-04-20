import client from '@/shared/api/client'
import type { StudentOut } from '@/shared/stores/auth.store'

export interface RegisterPayload {
  email: string
  full_name: string
  password: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
}

export const authApi = {
  register: (data: RegisterPayload) =>
    client.post<StudentOut>('/auth/register', data),

  login: (email: string, password: string) => {
    const form = new URLSearchParams()
    form.append('username', email)
    form.append('password', password)
    return client.post<TokenResponse>('/auth/token', form, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    })
  },

  getMe: () => client.get<StudentOut>('/auth/me'),

  biometricConsent: () =>
    client.post<{ message: string }>('/auth/biometric-consent'),

  uploadReferencePhoto: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return client.post<{ reference_photo_url: string }>(
      '/auth/upload-reference-photo',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    )
  },
}

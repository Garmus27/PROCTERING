import { useAuthStore } from '@/shared/stores/auth.store'
import { authApi, type RegisterPayload } from '@/shared/api/auth.api'

export function useAuth() {
  const { setAuth, setStudent, logout } = useAuthStore()

  const register = async (data: RegisterPayload) => {
    const res = await authApi.register(data)
    return res.data
  }

  const login = async (email: string, password: string) => {
    const { data: tokenData } = await authApi.login(email, password)
    // El interceptor lee del store → seteamos el token ANTES de llamar getMe
    useAuthStore.getState().setAuth(tokenData.access_token, null as never)
    const { data: student } = await authApi.getMe()
    setAuth(tokenData.access_token, student)
    return student
  }

  const acceptBiometricConsent = async () => {
    await authApi.biometricConsent()
    const { data: student } = await authApi.getMe()
    setStudent(student)
  }

  const uploadReferencePhoto = async (file: File) => {
    await authApi.uploadReferencePhoto(file)
    const { data: student } = await authApi.getMe()
    setStudent(student)
  }

  return { register, login, logout, acceptBiometricConsent, uploadReferencePhoto }
}

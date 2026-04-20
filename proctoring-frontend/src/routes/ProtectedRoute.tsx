import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/shared/stores/auth.store'

const BIOMETRIC_EXEMPT_PATHS = ['/biometric-consent', '/upload-photo']

interface ProtectedRouteProps {
  children: React.ReactNode
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { token, student } = useAuthStore()
  const location = useLocation()

  if (!token || !student) {
    const returnTo = encodeURIComponent(location.pathname)
    return <Navigate to={`/login?returnTo=${returnTo}`} replace />
  }

  const isExemptPath = BIOMETRIC_EXEMPT_PATHS.includes(location.pathname)

  if (!isExemptPath && !student.biometric_consent) {
    return <Navigate to="/biometric-consent" replace />
  }

  if (!isExemptPath && student.biometric_consent && !student.reference_photo_url) {
    return <Navigate to="/upload-photo" replace />
  }

  return <>{children}</>
}

import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/shared/stores/auth.store'
import { ProtectedRoute } from './ProtectedRoute'

interface AdminRouteProps {
  children: React.ReactNode
}

export function AdminRoute({ children }: AdminRouteProps) {
  const { student } = useAuthStore()

  return (
    <ProtectedRoute>
      {student && !student.is_admin ? (
        <Navigate to="/exams" replace />
      ) : (
        <>{children}</>
      )}
    </ProtectedRoute>
  )
}

import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { ProtectedRoute } from './ProtectedRoute'
import { AdminRoute } from './AdminRoute'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { RegisterPage } from '@/features/auth/pages/RegisterPage'
import { BiometricConsentPage } from '@/features/auth/pages/BiometricConsentPage'
import { UploadReferencePhotoPage } from '@/features/auth/pages/UploadReferencePhotoPage'
import { ExamListPage } from '@/features/exam/pages/ExamListPage'
import { PreExamSetupPage } from '@/features/exam/pages/PreExamSetupPage'
import { ActiveExamPage } from '@/features/proctoring/pages/ActiveExamPage'
import { PostExamReportPage } from '@/features/exam/pages/PostExamReportPage'
import { AdminDashboardPage } from '@/features/admin/pages/AdminDashboardPage'
import { AdminSessionsPage } from '@/features/admin/pages/AdminSessionsPage'
import { SessionDetailPage } from '@/features/admin/pages/SessionDetailPage'
import { ExamManagementPage } from '@/features/admin/pages/ExamManagementPage'

const router = createBrowserRouter([
  // --- Rutas públicas ---
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },

  // --- Rutas protegidas (sin guard biométrico) ---
  {
    path: '/biometric-consent',
    element: (
      <ProtectedRoute>
        <BiometricConsentPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/upload-photo',
    element: (
      <ProtectedRoute>
        <UploadReferencePhotoPage />
      </ProtectedRoute>
    ),
  },

  // --- Rutas protegidas (con guard biométrico completo) ---
  {
    path: '/exams',
    element: (
      <ProtectedRoute>
        <ExamListPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/exams/:examId/setup',
    element: (
      <ProtectedRoute>
        <PreExamSetupPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/exam/:sessionId/active',
    element: (
      <ProtectedRoute>
        <ActiveExamPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/exam/:sessionId/report',
    element: (
      <ProtectedRoute>
        <PostExamReportPage />
      </ProtectedRoute>
    ),
  },

  // --- Rutas admin ---
  {
    path: '/admin',
    element: (
      <AdminRoute>
        <AdminDashboardPage />
      </AdminRoute>
    ),
  },
  {
    path: '/admin/sessions',
    element: (
      <AdminRoute>
        <AdminSessionsPage />
      </AdminRoute>
    ),
  },
  {
    path: '/admin/sessions/:id',
    element: (
      <AdminRoute>
        <SessionDetailPage />
      </AdminRoute>
    ),
  },
  {
    path: '/admin/exams',
    element: (
      <AdminRoute>
        <ExamManagementPage />
      </AdminRoute>
    ),
  },

  // --- Fallback ---
  { path: '/', element: <LoginPage /> },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}

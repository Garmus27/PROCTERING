import axios from 'axios'
import { useAuthStore } from '@/shared/stores/auth.store'

const client = axios.create({
  baseURL: '/api/v1',
})

client.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout()
      const returnTo = encodeURIComponent(window.location.pathname)
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = `/login?returnTo=${returnTo}`
      }
    }
    return Promise.reject(error)
  }
)

export default client

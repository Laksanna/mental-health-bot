import axios from 'axios'

export const apiClient = axios.create({
  baseURL: '/',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30_000,
})

// Add token to request headers if available
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (res: import('axios').AxiosResponse) => res,
  (err: import('axios').AxiosError) => {
    console.error('[API Error]', err?.response?.data || err.message)
    return Promise.reject(err)
  }
)

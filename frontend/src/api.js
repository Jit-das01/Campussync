import axios from 'axios'

// Set VITE_API_URL in frontend/.env to point at another backend (e.g. http://localhost:5000).
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'https://campussync-jtdq.onrender.com',
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// An expired or invalid token sends the user back to the login page.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('token')) {
      localStorage.clear()
      window.location.assign('/login')
    }
    return Promise.reject(error)
  }
)

export const errorMessage = (err, fallback) => err.response?.data?.message || fallback

export default api

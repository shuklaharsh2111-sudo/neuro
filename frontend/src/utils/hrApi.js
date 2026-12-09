import axios from 'axios'

// Axios client for the HR recruitment API (/api/...), sending the login cookie.
const api = axios.create({ baseURL: '/api', withCredentials: true })

// A FormData body (resume upload) must not be sent with a JSON content type,
// or the file is lost. Let the browser add multipart/form-data with its boundary.
api.interceptors.request.use((config) => {
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.delete('Content-Type')
  }
  return config
})

export const errMsg = (err) => err?.response?.data?.message || err?.message || 'Something went wrong'

// Today as 'YYYY-MM-DD' in local time.
export const todayStr = () => {
  const n = new Date()
  const p = (x) => String(x).padStart(2, '0')
  return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`
}

export default api

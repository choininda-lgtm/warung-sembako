// Dev: default ke localhost:5000. Production: kosong = pakai domain yang sama (/api lewat reverse proxy).
const BASE = (
  import.meta.env.VITE_API_URL ??
  (import.meta.env.DEV ? 'http://localhost:5000' : '')
).replace(/\/$/, '')


export const getAssetUrl = (path) => {
  if (!path) return null

  if (/^https?:\/\//i.test(path)) return path

  return BASE + (path.startsWith('/') ? path : '/' + path)
}

const TOKEN_KEY = 'warung_admin_token'

export const getToken = () => {
  try { return sessionStorage.getItem(TOKEN_KEY) } catch { return null }
}
export const setToken = (token) => {
  try { sessionStorage.setItem(TOKEN_KEY, token) } catch { /* storage diblokir */ }
}
export const clearToken = () => {
  try { sessionStorage.removeItem(TOKEN_KEY) } catch { /* storage diblokir */ }
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function request(path, { method = 'GET', body, auth = false } = {}) {
  const headers = {}
  const isFormData = body instanceof FormData

  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json'
  }
  if (auth && getToken()) headers.Authorization = `Bearer ${getToken()}`

  let res
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers,
      body: body !== undefined
        ? (isFormData ? body : JSON.stringify(body))
        : undefined,
    })
  } catch {
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internet kamu.', 0)
  }

  let data = null
  try { data = await res.json() } catch { /* respons bukan JSON */ }

  if (!res.ok) {
    if (res.status === 401 && auth) {
      clearToken()
      window.dispatchEvent(new Event('admin-session-expired'))
    }
    throw new ApiError(data?.message || 'Terjadi kesalahan. Coba lagi.', res.status)
  }
  return data
}

export const api = {
  getProducts: () => request('/products'),
  login: (username, password) => request('/login', { method: 'POST', body: { username, password } }),
  me: () => request('/admin/me', { auth: true }),
  createProduct: (product) => request('/products', { method: 'POST', body: product, auth: true }),
  updateProduct: (id, changes) => request(`/products/${id}`, { method: 'PUT', body: changes, auth: true }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE', auth: true }),

  uploadProductImage: (id, file) => {
    const formData = new FormData()
    formData.append('image', file)

    return request(`/products/${id}/image`, {
      method: 'POST',
      body: formData,
      auth: true,
    })
  },

  checkout: (payload) => request('/checkout', { method: 'POST', body: payload }),
}

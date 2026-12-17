const localStatic = ['localhost', '127.0.0.1'].includes(location.hostname) && location.port === '5173'
const base = (window.AFTERGLOW_API_URL || (localStatic ? 'http://127.0.0.1:8000/api' : '/api')).replace(
  /\/$/,
  '',
)
const prefix = 'afterglow_'
export const session = {
  get user() {
    return JSON.parse(sessionStorage.getItem(prefix + 'user') || 'null')
  },
  get token() {
    return sessionStorage.getItem(prefix + 'token')
  },
  login({ user, token }) {
    this.clear()
    sessionStorage.setItem(prefix + 'user', JSON.stringify(user))
    sessionStorage.setItem(prefix + 'token', token)
  },
  clear() {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith(prefix))
      .forEach((key) => sessionStorage.removeItem(key))
  },
  invite(id, mode, token) {
    const key = prefix + (mode === 'view' ? 'invite' : mode) + '_' + id
    if (token) sessionStorage.setItem(key, token)
    return sessionStorage.getItem(key)
  },
}
export async function request(
  path,
  { data, method = data ? 'POST' : 'GET', invite, blob = false, signal } = {},
) {
  const headers = {}
  if (session.token) headers.Authorization = 'Token ' + session.token
  if (invite) headers['X-Universe-Invite'] = invite
  let body = data
  if (data && !(data instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(data)
  }
  // Serialized attachment paths include /api; the configured base already has it.
  const route = path.replace(/^\/api\//, '/')
  let res
  try {
    res = await fetch(base + route, { headers, body, method, signal, cache: 'no-store' })
  } catch (e) {
    if (signal?.aborted) throw e
    throw Error('Could not reach Afterglow. Check your connection and try again.')
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    if (res.status === 401 && headers.Authorization) {
      session.clear()
      if (invite && method === 'GET') return request(path, { invite, blob, signal })
      throw Error('Please sign in again to continue.')
    }
    const msg = typeof err.detail === 'string' ? err.detail : Object.values(err).flat().join(' ')
    throw Error(msg || 'Unable to complete this request (' + res.status + ').')
  }
  if (res.status === 204) return null
  return blob ? res.blob() : res.json()
}

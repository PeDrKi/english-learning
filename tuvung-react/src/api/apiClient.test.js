import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, getCurrentUser, onSessionChange, refreshSession, setSession } from './apiClient'

// Giả lập fetch: mỗi lần gọi lấy phản hồi kế tiếp trong hàng đợi (hoặc từ hàm `route`).
function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => (body === undefined ? '' : 'application/json') },
    json: async () => body,
  }
}
const session = (token, email = 'an@example.com') => ({
  access_token: token,
  token_type: 'bearer',
  expires_in: 900,
  user: { id: 'u1', email, is_super_admin: false },
})
const expired = () => jsonResponse(401, { error: { code: 'token_expired', message: 'Phiên đăng nhập đã hết hạn.' } })

let fetchMock
beforeEach(() => {
  setSession(null)
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const lastCall = () => fetchMock.mock.calls.at(-1)

describe('apiClient — gọi API', () => {
  it('trả { data } khi thành công, gửi kèm access token hiện tại', async () => {
    setSession(session('tok-1'))
    fetchMock.mockResolvedValueOnce(jsonResponse(200, [{ id: 'd1' }]))
    const res = await api.get('/decks')
    expect(res).toEqual({ data: [{ id: 'd1' }], error: null })
    const [url, init] = lastCall()
    expect(url).toBe('http://localhost:3000/decks')
    expect(init.headers.Authorization).toBe('Bearer tok-1')
    expect(init.credentials).toBe('omit') // cookie refresh không gửi kèm request dữ liệu
  })

  it('gửi body JSON; request /auth/* kèm cookie (credentials: include)', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, session('t')))
    await api.post('/auth/login', { email: 'a@b.com', password: 'x' })
    const [, init] = lastCall()
    expect(init.method).toBe('POST')
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(init.body)).toEqual({ email: 'a@b.com', password: 'x' })
    expect(init.credentials).toBe('include')
  })

  it('lỗi từ BE → { error: { code, message, status } } giữ nguyên thông báo tiếng Việt', async () => {
    setSession(session('t'))
    fetchMock.mockResolvedValueOnce(
      jsonResponse(403, { error: { code: 'forbidden', message: 'Chỉ trưởng nhóm mới sửa được.' } }),
    )
    const res = await api.patch('/decks/d1', { name: 'x' })
    expect(res.data).toBeNull()
    expect(res.error).toMatchObject({ code: 'forbidden', message: 'Chỉ trưởng nhóm mới sửa được.', status: 403 })
  })

  it('mất mạng → lỗi network_error với thông báo tiếng Việt', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const res = await api.get('/decks')
    expect(res.error).toMatchObject({ code: 'network_error', status: 0 })
    expect(res.error.message).toMatch(/Không kết nối được máy chủ/)
  })

  it('204 No Content → data = null, không lỗi', async () => {
    setSession(session('t'))
    fetchMock.mockResolvedValueOnce(jsonResponse(204))
    expect(await api.del('/words/w1')).toEqual({ data: null, error: null })
  })
})

describe('apiClient — tự làm mới phiên', () => {
  it('access token hết hạn → refresh rồi gửi lại request với token MỚI', async () => {
    setSession(session('old'))
    fetchMock
      .mockResolvedValueOnce(expired())
      .mockResolvedValueOnce(jsonResponse(200, session('new')))
      .mockResolvedValueOnce(jsonResponse(200, [{ id: 'w1' }]))
    const res = await api.get('/words')
    expect(res.data).toEqual([{ id: 'w1' }])
    expect(fetchMock.mock.calls.map(([url]) => url.replace('http://localhost:3000', ''))).toEqual([
      '/words',
      '/auth/refresh',
      '/words',
    ])
    expect(lastCall()[1].headers.Authorization).toBe('Bearer new')
  })

  it('nhiều request cùng hết hạn → chỉ refresh MỘT lần', async () => {
    setSession(session('old'))
    fetchMock.mockImplementation(async (url, init) => {
      if (url.endsWith('/auth/refresh')) return jsonResponse(200, session('new'))
      return init.headers.Authorization === 'Bearer new' ? jsonResponse(200, []) : expired()
    })
    const results = await Promise.all([api.get('/decks'), api.get('/words'), api.get('/progress')])
    expect(results.every((r) => r.error === null)).toBe(true)
    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1)
  })

  it('refresh thất bại → xoá phiên và báo cho listener (AuthContext hiện màn đăng nhập)', async () => {
    setSession(session('old'))
    const listener = vi.fn()
    const unsubscribe = onSessionChange(listener)
    fetchMock
      .mockResolvedValueOnce(expired())
      .mockResolvedValueOnce(jsonResponse(401, { error: { code: 'invalid_refresh_token', message: 'Hết phiên.' } }))
    const res = await api.get('/words')
    expect(res.error.code).toBe('token_expired')
    expect(getCurrentUser()).toBeNull()
    // Kèm lý do 'expired' → màn đăng nhập nói rõ "phiên đã hết hạn".
    expect(listener).toHaveBeenLastCalledWith(null, 'expired')
    unsubscribe()
  })

  it('lỗi mạng khi refresh KHÔNG xoá phiên (có thể chỉ rớt mạng tạm thời)', async () => {
    setSession(session('old'))
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const res = await refreshSession()
    expect(res.error.code).toBe('network_error')
    expect(getCurrentUser()).not.toBeNull()
  })

  it('token không còn hợp lệ (VD: tài khoản bị xoá) → xoá phiên', async () => {
    setSession(session('t'))
    fetchMock.mockResolvedValueOnce(jsonResponse(401, { error: { code: 'invalid_token', message: 'x' } }))
    await api.get('/decks')
    expect(getCurrentUser()).toBeNull()
  })

  it('tài khoản vừa bị khoá (403 account_disabled) → xoá phiên, về màn đăng nhập', async () => {
    setSession(session('t'))
    fetchMock.mockResolvedValueOnce(
      jsonResponse(403, { error: { code: 'account_disabled', message: 'Tài khoản đã bị khoá.' } }),
    )
    const listener = vi.fn()
    const unsubscribe = onSessionChange(listener)
    const res = await api.get('/decks')
    expect(res.error.code).toBe('account_disabled')
    expect(getCurrentUser()).toBeNull()
    expect(listener).toHaveBeenLastCalledWith(null, 'disabled')
    unsubscribe()
  })

  it('mở app khi chưa đăng nhập (refresh 401, chưa có ai) → KHÔNG kèm lý do hết phiên', async () => {
    setSession(null)
    const listener = vi.fn()
    const unsubscribe = onSessionChange(listener)
    fetchMock.mockResolvedValueOnce(jsonResponse(401, { error: { code: 'invalid_refresh_token', message: 'x' } }))
    await refreshSession()
    expect(listener).toHaveBeenLastCalledWith(null, undefined)
    unsubscribe()
  })

  it('403 thông thường (không có quyền) KHÔNG xoá phiên', async () => {
    setSession(session('t'))
    fetchMock.mockResolvedValueOnce(jsonResponse(403, { error: { code: 'forbidden', message: 'x' } }))
    await api.get('/admin/users')
    expect(getCurrentUser()).not.toBeNull()
  })

  it('refreshSession thành công → lưu user mới', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, session('t', 'moi@example.com')))
    await refreshSession()
    expect(getCurrentUser().email).toBe('moi@example.com')
  })
})

describe('apiClient — mở app khi mất mạng (chế độ ngoại tuyến)', () => {
  const offlineFetch = () => fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  // Giả lập "đã đăng nhập ở lần mở app trước, giờ mở lại": user còn nhớ trên máy, token thì không.
  function reopenApp() {
    setSession(session('cu'))
    const remembered = localStorage.getItem('tv_user')
    setSession(null)
    localStorage.setItem('tv_user', remembered)
  }

  it('mất mạng lúc khôi phục phiên → vào app bằng người dùng nhớ trên máy', async () => {
    reopenApp()
    const listener = vi.fn()
    const unsubscribe = onSessionChange(listener)
    offlineFetch()
    const res = await refreshSession()
    expect(res.error.code).toBe('network_error')
    expect(getCurrentUser()).toMatchObject({ id: 'u1', email: 'an@example.com' })
    expect(listener).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'u1' }))
    unsubscribe()
  })

  it('chưa từng đăng nhập trên máy này → mất mạng vẫn là khách', async () => {
    offlineFetch()
    await refreshSession()
    expect(getCurrentUser()).toBeNull()
  })

  it('đang ngoại tuyến: request dữ liệu tự lấy access token trước; có mạng lại → gửi kèm token mới', async () => {
    reopenApp()
    offlineFetch()
    await refreshSession()

    offlineFetch() // vẫn mất mạng → trả lỗi mạng, không gửi request dữ liệu thiếu token
    expect((await api.get('/decks')).error.code).toBe('network_error')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(lastCall()[0]).toBe('http://localhost:3000/auth/refresh')

    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, session('moi')))
      .mockResolvedValueOnce(jsonResponse(200, [{ id: 'd1' }]))
    expect((await api.get('/decks')).data).toEqual([{ id: 'd1' }])
    expect(lastCall()[1].headers.Authorization).toBe('Bearer moi')
  })

  it('có mạng lại nhưng phiên đã hết → xoá phiên và quên người dùng trên máy', async () => {
    reopenApp()
    offlineFetch()
    await refreshSession()
    fetchMock.mockResolvedValueOnce(
      jsonResponse(401, { error: { code: 'invalid_refresh_token', message: 'Hết phiên.' } }),
    )
    const res = await api.get('/decks')
    expect(res.error.code).toBe('invalid_refresh_token')
    expect(getCurrentUser()).toBeNull()
    expect(localStorage.getItem('tv_user')).toBeNull()
  })

  it('đăng xuất (setSession(null)) quên luôn người dùng nhớ trên máy', () => {
    setSession(session('t'))
    expect(JSON.parse(localStorage.getItem('tv_user')).id).toBe('u1')
    setSession(null)
    expect(localStorage.getItem('tv_user')).toBeNull()
  })
})

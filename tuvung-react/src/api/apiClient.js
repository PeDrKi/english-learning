// ============================================================
// apiClient — lớp DUY NHẤT nói chuyện với backend tuvung-api (thay cho Supabase trước đây).
//
// Mọi hàm trả về `{ data, error }` — CÙNG hình dạng với supabase-js — để các context phía trên
// không phải đổi cách xử lý kết quả. `error` = { message, code, status }: `message` là tiếng
// Việt do BE trả; `code` ổn định để rẽ nhánh logic (xem README của BE). Khi HIỂN THỊ lỗi cho
// người dùng, luôn đi qua apiErrorMessage(error) (lib/apiErrors.js) để ra đúng ngôn ngữ giao diện.
//
// Phiên đăng nhập:
//   • Access token (JWT, sống 15 phút) CHỈ nằm trong biến ở module này — không localStorage,
//     nên script lạ (XSS) không đọc trộm được từ bộ nhớ trình duyệt.
//   • Refresh token nằm trong cookie httpOnly do BE đặt, JS không đọc được; chỉ được gửi kèm
//     các request tới /auth/* (credentials: 'include').
//   • Access token hết hạn (BE trả 401 `token_expired`) → tự gọi /auth/refresh rồi gửi lại
//     request 1 lần. Nhiều request cùng hết hạn một lúc chỉ refresh MỘT lần, dùng chung kết quả.
//   • Refresh thất bại (phiên hết hạn/bị thu hồi) → xoá phiên, báo cho AuthContext để hiện
//     màn đăng nhập.
//   • MẤT MẠNG lúc mở app: không refresh được nhưng cũng chưa chắc phiên đã hết → dùng tạm
//     thông tin người dùng nhớ trên máy (chỉ id/email, KHÔNG có token) để vào app ở chế độ
//     ngoại tuyến. Khi có mạng lại, request đầu tiên tự refresh để lấy access token thật.
// ============================================================

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '')

const NETWORK_ERROR = {
  code: 'network_error',
  message: 'Không kết nối được máy chủ — kiểm tra mạng và thử lại.',
  status: 0,
}

// Người dùng đăng nhập gần nhất trên máy này — chỉ thông tin hiển thị (id, email, cờ super
// admin), không phải bí mật và không cấp được quyền gì: mọi request vẫn cần access token thật.
const USER_CACHE_KEY = 'tv_user'

function readCachedUser() {
  try {
    const user = JSON.parse(localStorage.getItem(USER_CACHE_KEY))
    return user && typeof user.id === 'string' ? user : null
  } catch {
    return null
  }
}

function writeCachedUser(user) {
  try {
    if (user) localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user))
    else localStorage.removeItem(USER_CACHE_KEY)
  } catch {
    // localStorage bị chặn/đầy → bỏ qua, chỉ mất khả năng mở app khi không có mạng.
  }
}

let accessToken = null
let currentUser = null
const listeners = new Set()

// Đăng ký nghe thay đổi phiên (đăng nhập, đăng xuất, hết phiên). Trả về hàm huỷ đăng ký.
export function onSessionChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getCurrentUser() {
  return currentUser
}

// session = body phản hồi của các endpoint /auth trả phiên ({ access_token, user, ... }),
// hoặc null để xoá phiên. `endReason` ('expired' | 'disabled') chỉ có khi phiên bị MÁY CHỦ kết
// thúc giữa chừng — màn đăng nhập dùng nó để nói lý do thay vì tự dưng bật ra như bị lỗi.
export function setSession(session, endReason) {
  accessToken = session?.access_token ?? null
  currentUser = session?.user ?? null
  writeCachedUser(currentUser)
  listeners.forEach((listener) => listener(currentUser, currentUser ? undefined : endReason))
}

// Cập nhật thông tin người dùng (VD vừa đổi tên hiển thị) mà KHÔNG đổi phiên/access token.
export function setCurrentUser(user) {
  if (!currentUser || !user) return
  currentUser = user
  writeCachedUser(currentUser)
  listeners.forEach((listener) => listener(currentUser))
}

async function send(method, path, body) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  let res
  try {
    res = await fetch(API_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: path.startsWith('/auth/') ? 'include' : 'omit',
    })
  } catch {
    return { ok: false, status: 0, body: { error: NETWORK_ERROR } }
  }
  let json = null
  if (res.status !== 204 && (res.headers.get('content-type') || '').includes('application/json')) {
    json = await res.json().catch(() => null)
  }
  return { ok: res.ok, status: res.status, body: json }
}

function toResult(res) {
  if (res.ok) return { data: res.body, error: null }
  const err = res.body?.error
  return {
    data: null,
    error: {
      code: err?.code || 'unknown_error',
      message: err?.message || `Máy chủ trả lỗi ${res.status}.`,
      status: res.status,
      details: err?.details,
    },
  }
}

let refreshing = null

// Đổi cookie refresh lấy phiên mới. Gọi khi mở app (khôi phục phiên) và khi access token hết
// hạn. Lỗi mạng KHÔNG xoá phiên (có thể chỉ rớt mạng tạm thời); 401 thì xoá.
export function refreshSession() {
  if (!refreshing) {
    refreshing = send('POST', '/auth/refresh')
      .then((res) => {
        if (res.ok) setSession(res.body)
        // Đang đăng nhập mà gia hạn bị từ chối → hết phiên; lúc mở app chưa có ai thì chỉ là chưa đăng nhập.
        else if (res.status === 401) setSession(null, currentUser ? 'expired' : undefined)
        else if (res.status === 0 && !currentUser) {
          // Mất mạng lúc mở app → vào chế độ ngoại tuyến bằng người dùng nhớ trên máy (nếu có).
          const cached = readCachedUser()
          if (cached) {
            currentUser = cached
            listeners.forEach((listener) => listener(currentUser))
          }
        }
        return toResult(res)
      })
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

export async function request(method, path, body) {
  // Đang ở chế độ ngoại tuyến (biết người dùng nhưng chưa có access token): thử lấy token trước.
  // Vẫn mất mạng → trả lỗi mạng luôn; phiên đã hết → refreshSession tự xoá phiên.
  if (!accessToken && currentUser && !path.startsWith('/auth/')) {
    const refreshed = await refreshSession()
    if (refreshed.error) return { data: null, error: refreshed.error }
  }
  let res = await send(method, path, body)
  if (res.status === 401 && res.body?.error?.code === 'token_expired') {
    const refreshed = await refreshSession()
    if (!refreshed.error) res = await send(method, path, body)
  }
  // Tài khoản vừa bị khoá → về màn đăng nhập (đăng nhập lại sẽ hiện lý do).
  if (res.status === 403 && res.body?.error?.code === 'account_disabled' && currentUser) setSession(null, 'disabled')
  // Token không còn hợp lệ (VD: tài khoản bị xoá) → coi như hết phiên.
  if (res.status === 401 && !path.startsWith('/auth/') && accessToken) setSession(null, 'expired')
  return toResult(res)
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body ?? {}),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  del: (path) => request('DELETE', path),
}

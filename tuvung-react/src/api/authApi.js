import { api, refreshSession, request, setCurrentUser, setSession } from './apiClient'

// Xác thực qua tuvung-api. Các hàm đăng nhập/đăng ký/đặt lại mật khẩu tự lưu phiên vào
// apiClient khi thành công (apiClient sẽ báo cho AuthContext qua onSessionChange).

async function withSession(promise) {
  const result = await promise
  // Đăng ký khi máy chủ bật xác nhận email trả 202 không kèm phiên → chưa đăng nhập.
  if (!result.error && result.data?.access_token) setSession(result.data)
  return result
}

// Khôi phục phiên khi mở app: đổi cookie refresh (nếu còn) lấy access token mới.
export function restoreSession() {
  return refreshSession()
}

export function signInWithPassword(email, password) {
  return withSession(api.post('/auth/login', { email, password }))
}

// displayName không bắt buộc: bỏ trống thì không gửi (BE để null, giao diện hiện email).
// Máy chủ bật xác nhận email → data = { verification_required: true, email }, chưa có phiên.
export function signUpWithPassword(email, password, displayName) {
  const name = displayName?.trim()
  return withSession(api.post('/auth/register', { email, password, ...(name ? { display_name: name } : {}) }))
}

// Đổi tên hiển thị (chuỗi rỗng = xoá tên). Thành công → cập nhật người dùng đang đăng nhập.
export async function updateProfile(displayName) {
  const result = await api.put('/auth/profile', { display_name: displayName.trim() || null })
  if (!result.error) setCurrentUser(result.data.user)
  return result
}

export async function signOut() {
  const result = await request('POST', '/auth/logout', {})
  setSession(null) // xoá phiên ở máy kể cả khi gọi server lỗi (VD: mất mạng)
  return result
}

// Bấm link xác nhận trong email → BE kích hoạt tài khoản và trả phiên (đăng nhập luôn).
export function verifyEmail(token) {
  return withSession(api.post('/auth/verify-email', { token }))
}

export function resendVerification(email) {
  return api.post('/auth/resend-verification', { email })
}

export function requestPasswordReset(email) {
  return api.post('/auth/forgot-password', { email })
}

// Đặt mật khẩu mới bằng token trong link email → BE trả phiên mới (đang đăng nhập luôn).
export function resetPasswordWithToken(token, password) {
  return withSession(api.post('/auth/reset-password', { token, password }))
}

// Đổi mật khẩu khi đang đăng nhập → BE đăng xuất mọi thiết bị khác và trả phiên mới cho máy này.
export function changePassword(currentPassword, newPassword) {
  return withSession(api.put('/auth/password', { current_password: currentPassword, password: newPassword }))
}

// Các thiết bị đang đăng nhập: [{ id, user_agent, created_at, last_active_at, current }].
export function listSessions() {
  return api.get('/auth/sessions')
}

export function revokeSession(sessionId) {
  return api.del(`/auth/sessions/${sessionId}`)
}

// Đăng xuất mọi thiết bị khác, giữ thiết bị này. data = { revoked: số thiết bị }.
export function revokeOtherSessions() {
  return api.del('/auth/sessions')
}

// Xoá vĩnh viễn tài khoản (cần nhập lại mật khẩu). Thành công → xoá phiên ở máy.
export async function deleteAccount(password) {
  const result = await request('DELETE', '/auth/account', { password })
  if (!result.error) setSession(null)
  return result
}

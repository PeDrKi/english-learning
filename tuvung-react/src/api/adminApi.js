import { api } from './apiClient'

// Quản trị tài khoản — chỉ super admin gọi được (BE trả 403 cho người khác).
export const ADMIN_PAGE_SIZE = 50

// 1 trang tài khoản, mới đăng ký trước. data = { items: [user], next_cursor }.
// user = { id, email, role, is_admin, is_super_admin, created_at, disabled_at, word_count, last_active_at }.
export function listUsers({ q, cursor } = {}) {
  const params = new URLSearchParams({ limit: String(ADMIN_PAGE_SIZE) })
  if (q) params.set('q', q)
  if (cursor) params.set('cursor', cursor)
  return api.get(`/admin/users?${params}`)
}

// role: 'user' | 'admin' (super admin chỉ gán được bằng SQL). data = user sau khi đổi.
export function setUserRole(userId, role) {
  return api.patch(`/admin/users/${userId}`, { role })
}

// Khoá (true) / mở khoá (false). Khoá → người đó bị đăng xuất khỏi mọi thiết bị ngay.
export function setUserDisabled(userId, disabled) {
  return api.patch(`/admin/users/${userId}`, { disabled })
}

export function deleteUser(userId) {
  return api.del(`/admin/users/${userId}`)
}

export const OVERVIEW_RANGES = [7, 30, 90]

// Số liệu gộp toàn hệ thống cho tab "Tổng quan". data = {
//   generated_at, time_zone,
//   totals: { users, admins, disabled_users, groups, decks, words, phrases },
//   new_users: { last_7_days, last_30_days },
//   active_users: { today, last_7_days, last_30_days },   — số người có ôn tập trong khoảng đó
//   reviews: { today, last_7_days },
//   daily: [{ date: 'YYYY-MM-DD', new_users, active_users, reviews }]  — `days` dòng, cũ → mới
// }
export function getOverview(days = 30) {
  return api.get(`/admin/overview?days=${days}`)
}

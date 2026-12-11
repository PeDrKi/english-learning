import { api } from './apiClient'

// Cài đặt học — đồng bộ qua mọi thiết bị. Chưa lưu lần nào → BE trả giá trị mặc định.
export function getUserSettings() {
  return api.get('/settings')
}

// Danh sách field được gửi lên, viết TƯỜNG MINH để không vô tình đẩy state nội bộ của app lên
// máy chủ. Mặt khác của sự tường minh đó: thêm cài đặt mới mà quên thêm vào đây thì nó bị âm
// thầm bỏ rơi — BE vẫn trả 200, giao diện vẫn báo đã lưu, nhưng không có gì được lưu. Đã xảy ra
// một lần với nhóm `reminder_*`, nên có test giữ cho hai bên khớp nhau (SettingsContext.test.jsx).
const FIELDS = [
  'new_cards_per_day',
  'session_size',
  'daily_goal',
  'reviews_per_day',
  'reminder_enabled',
  'reminder_hour',
  'reminder_tz',
  // Lịch ôn thông minh (migration 030).
  'personalization_enabled',
  'ml_notice_seen_at',
]

// Gửi field nào BE đổi field đó (field không gửi giữ nguyên).
export function upsertUserSettings(patch) {
  const body = {}
  for (const key of FIELDS) if (patch[key] !== undefined) body[key] = patch[key]
  return api.put('/settings', body)
}

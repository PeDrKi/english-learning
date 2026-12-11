import { api } from './apiClient'

// Bài đọc + ghi chú (trang "Đọc & ghi chú") — sổ tay cá nhân. PATCH với `notes` thay cả danh sách.
export function listReadings() {
  return api.get('/readings')
}

export function insertReading(payload) {
  return api.post('/readings', payload)
}

export function updateReading(id, patch) {
  return api.patch(`/readings/${id}`, patch)
}

export function deleteReading(id) {
  return api.del(`/readings/${id}`)
}

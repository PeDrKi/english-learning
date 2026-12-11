import { api } from './apiClient'

// Bộ bài đọc (migration 031) — sổ tay cá nhân; mỗi bộ gắn với một chủ đề từ vựng (deck_id).
export function listCollections() {
  return api.get('/reading-collections')
}

// Không gửi deck_id → máy chủ tạo ngay chủ đề cá nhân cùng tên.
export function createCollection(payload) {
  return api.post('/reading-collections', payload)
}

export function updateCollection(id, patch) {
  return api.patch(`/reading-collections/${id}`, patch)
}

// deleteReadings: xoá luôn các bài đọc trong bộ (mặc định chỉ đưa chúng về "Ghi chú").
export function deleteCollection(id, { deleteReadings = false } = {}) {
  return api.del(`/reading-collections/${id}${deleteReadings ? '?delete_readings=true' : ''}`)
}

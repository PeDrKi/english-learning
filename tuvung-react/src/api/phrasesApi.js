import { api } from './apiClient'

// Câu giao tiếp — sổ tay cá nhân, BE chỉ trả/cho sửa câu của chính người đang đăng nhập.
export function listPhrases() {
  return api.get('/phrases')
}

export function insertPhrase(payload) {
  return api.post('/phrases', payload)
}

export function updatePhrase(id, patch) {
  return api.patch(`/phrases/${id}`, patch)
}

// Kết quả ôn một câu (migration 006) — tách khỏi updatePhrase (nội dung câu).
export function updatePhraseProgress(id, fields) {
  return api.patch(`/phrases/${id}/progress`, fields)
}

export function deletePhrase(id) {
  return api.del(`/phrases/${id}`)
}

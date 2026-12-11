import { api } from './apiClient'

// Collocation (giới từ cố định, mẫu động từ). Chia sẻ theo luật của từ vựng: BE trả cả mục trong
// chủ đề nhóm mình tham gia; mỗi người có tiến trình học riêng.
export function listCollocations() {
  return api.get('/collocations')
}

export function insertCollocation(payload) {
  return api.post('/collocations', payload)
}

export function insertCollocations(items) {
  return api.post('/collocations/bulk', { collocations: items })
}

export function updateCollocation(id, patch) {
  return api.patch(`/collocations/${id}`, patch)
}

export function updateCollocationProgress(id, fields) {
  return api.patch(`/collocations/${id}/progress`, fields)
}

export function deleteCollocation(id) {
  return api.del(`/collocations/${id}`)
}

import { api } from './apiClient'

// Cộng đồng: chủ đề công khai, "Lưu vào thư viện" (theo dõi), "Sao chép", bật/tắt công khai.
export function listPublicDecks(q = '') {
  const query = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''
  return api.get(`/community/decks${query}`)
}

export function getPublicDeck(id) {
  return api.get(`/community/decks/${id}`)
}

export function followDeck(id) {
  return api.post(`/community/decks/${id}/follow`)
}

export function unfollowDeck(id) {
  return api.del(`/community/decks/${id}/follow`)
}

export function copyDeck(id) {
  return api.post(`/community/decks/${id}/copy`)
}

export function publishDeck(id, description) {
  return api.put(`/community/decks/${id}/publish`, { description })
}

export function unpublishDeck(id, { revokeFollowers = false } = {}) {
  return api.post(`/community/decks/${id}/unpublish`, { revoke_followers: revokeFollowers })
}

// Nhận xét: wordId bỏ trống = nhận xét chung cho cả chủ đề.
export function listComments(deckId, wordId) {
  return api.get(`/community/decks/${deckId}/comments${wordId ? `?word_id=${wordId}` : ''}`)
}

export function addComment(deckId, body, wordId) {
  return api.post(`/community/decks/${deckId}/comments`, { body, word_id: wordId || null })
}

export function deleteComment(id) {
  return api.del(`/community/comments/${id}`)
}

// Đề xuất chỉnh sửa (sửa / thêm / xoá từ) và duyệt.
export function createSuggestion(deckId, payload) {
  return api.post(`/community/decks/${deckId}/suggestions`, payload)
}

export function listDeckSuggestions(deckId, status = 'pending') {
  return api.get(`/community/decks/${deckId}/suggestions?status=${status}`)
}

export function listMySuggestions() {
  return api.get('/community/suggestions/mine')
}

export function acceptSuggestion(id, { note = '', force = false } = {}) {
  return api.post(`/community/suggestions/${id}/accept`, { note, force })
}

export function rejectSuggestion(id, note = '') {
  return api.post(`/community/suggestions/${id}/reject`, { note })
}

export function withdrawSuggestion(id) {
  return api.del(`/community/suggestions/${id}`)
}

// Thông báo cộng đồng (số chưa đọc + 50 mục mới nhất) và báo cáo vi phạm.
export function listNotifications() {
  return api.get('/community/notifications')
}

export function markNotificationsRead() {
  return api.post('/community/notifications/read')
}

export function reportContent(targetType, targetId, reason) {
  return api.post('/community/reports', { target_type: targetType, target_id: targetId, reason })
}

// Kiểm duyệt (chỉ super admin).
export function listReports(status = 'open') {
  return api.get(`/admin/community/reports?status=${status}`)
}

export function closeReport(id, status) {
  return api.post(`/admin/community/reports/${id}/close`, { status })
}

// action: 'hide' | 'unhide' cho decks/comments, 'block' | 'unblock' cho users.
export function moderate(kind, id, action) {
  return api.post(`/admin/community/${kind}/${id}/${action}`)
}

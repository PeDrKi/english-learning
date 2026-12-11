import { api } from './apiClient'

// Bài đọc cộng đồng (migration 033): chia sẻ cả BỘ hoặc TỪNG bài lẻ, xem chỉ đọc, lưu, sao chép, nhận xét.
export function listPublicReadings({ q = '', saved = false } = {}) {
  const params = new URLSearchParams()
  if (q.trim()) params.set('q', q.trim())
  if (saved) params.set('saved', 'true')
  const query = params.toString()
  return api.get(`/community/readings${query ? `?${query}` : ''}`)
}

// type: 'collection' | 'reading'
const base = (type, id) =>
  type === 'collection' ? `/community/reading-collections/${id}` : `/community/readings/${id}`

export const getPublic = (type, id) => api.get(base(type, id))

// collection: { description?, include_translations, publish_deck }; reading: { include_translations }
export const publish = (type, id, options) => api.put(`${base(type, id)}/publish`, options)
export const unpublish = (type, id) => api.post(`${base(type, id)}/unpublish`)
export const follow = (type, id) => api.post(`${base(type, id)}/follow`)
export const unfollow = (type, id) => api.del(`${base(type, id)}/follow`)
export const copy = (type, id) => api.post(`${base(type, id)}/copy`)

// Nhận xét: cả bộ (readingId bỏ trống), 1 trang trong bộ (type 'collection' + readingId), bài lẻ (type 'reading').
export function listComments(type, id, readingId) {
  return api.get(`${base(type, id)}/comments${readingId ? `?reading_id=${readingId}` : ''}`)
}
export function addComment(type, id, body, readingId) {
  return api.post(`${base(type, id)}/comments`, readingId ? { body, reading_id: readingId } : { body })
}
export const deleteComment = (id) => api.del(`/community/reading-comments/${id}`)

// Đề xuất sửa bài đọc (migration 034). kind: add_note | edit_note | translation | typo.
export const createSuggestion = (readingId, body) => api.post(`/community/readings/${readingId}/suggestions`, body)
export const listSuggestions = (readingId, status = 'pending') =>
  api.get(`/community/readings/${readingId}/suggestions?status=${status}`)
export const listMySuggestions = () => api.get('/community/reading-suggestions/mine')
export const pendingSuggestionCounts = () => api.get('/community/reading-suggestions/pending-counts')
export const acceptSuggestion = (id, { note = '', force = false } = {}) =>
  api.post(`/community/reading-suggestions/${id}/accept`, { note, force })
export const rejectSuggestion = (id, note = '') => api.post(`/community/reading-suggestions/${id}/reject`, { note })
export const withdrawSuggestion = (id) => api.del(`/community/reading-suggestions/${id}`)

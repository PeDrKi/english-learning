import { api } from './apiClient'

// Chủ đề. Chủ sở hữu luôn là người đang đăng nhập — BE bỏ qua user_id trong payload.
export function listDecks() {
  return api.get('/decks')
}

export function insertDeck(payload) {
  return api.post('/decks', payload)
}

// Tạo nhiều chủ đề cá nhân một lần (nhập file).
export function insertDecks(payloads) {
  return api.post('/decks/bulk', { decks: payloads.map(({ name, color }) => ({ name, color })) })
}

export function updateDeckName(id, name) {
  return api.patch(`/decks/${id}`, { name })
}

// chapterId = null → bỏ chủ đề ra khỏi chương.
export function updateDeckChapter(id, chapterId) {
  return api.patch(`/decks/${id}`, { chapter_id: chapterId })
}

export function deleteDeck(id) {
  return api.del(`/decks/${id}`)
}

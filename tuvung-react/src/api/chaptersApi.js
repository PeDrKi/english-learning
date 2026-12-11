import { api } from './apiClient'

// Chương: gom nhiều chủ đề (bài) thành một cụm. Phân quyền giống hệt chủ đề (BE thực thi).
export function listChapters() {
  return api.get('/chapters')
}

export function insertChapter(payload) {
  return api.post('/chapters', payload)
}

export function updateChapterName(id, name) {
  return api.patch(`/chapters/${id}`, { name })
}

export function deleteChapter(id) {
  return api.del(`/chapters/${id}`)
}

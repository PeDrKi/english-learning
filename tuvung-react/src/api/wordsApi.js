import { api } from './apiClient'
import { fetchAllPages } from './paging'

// Từ vựng (chỉ phần NỘI DUNG — tiến trình học ở progressApi). BE tự tạo dòng word_progress
// khi thêm từ và bỏ qua user_id trong payload.
// Tải theo trang (danh sách có thể vài nghìn từ) rồi ghép lại — data vẫn là mảng đầy đủ.
// `onPage`: xem fetchAllPages — cho phép hiện từ ngay sau trang đầu thay vì chờ tải hết.
export function listWords(onPage) {
  return fetchAllPages('/words', undefined, onPage)
}

export function insertWord(payload) {
  return api.post('/words', payload)
}

// Thêm tối đa 1000 từ một lần; 1 từ lỗi là BE từ chối cả lô.
export function insertWords(payloads) {
  return api.post('/words/bulk', { words: payloads })
}

export function updateWordContent(id, patch) {
  return api.patch(`/words/${id}`, patch)
}

export function deleteWord(id) {
  return api.del(`/words/${id}`)
}

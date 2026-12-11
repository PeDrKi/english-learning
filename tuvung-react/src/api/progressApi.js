import { api } from './apiClient'
import { fetchAllPages } from './paging'

// Tiến trình học (SRS 2 chiều + thống kê quiz) — luôn là của RIÊNG người đang đăng nhập.
// Tải theo trang rồi ghép lại — data vẫn là mảng đầy đủ.
export function listMyProgress() {
  return fetchAllPages('/progress')
}

// Ghi các field tiến trình cho 1 từ (BE tự tạo dòng nếu chưa có). `row` giữ đúng hình dạng
// cũ { word_id, user_id, ...field } để DataContext không phải đổi.
export function upsertProgress(row) {
  const { word_id, user_id, id, ...fields } = row
  void user_id
  void id
  return api.patch(`/progress/${word_id}`, fields)
}

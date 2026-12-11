import { api } from './apiClient'

// Nhật ký ôn tập — nguồn cho chuỗi ngày học và thống kê.
//
// Hai lời gọi khác nhau, cố ý:
//   • listRecentReviewLog: TỪNG DÒNG, chỉ dùng cho HÔM NAY (cần word_id để biết từ nào đã được
//     giới thiệu trong ngày, và đếm số thẻ đã ôn để trừ vào giới hạn mỗi ngày).
//   • listReviewDays: số lượt theo từng NGÀY cho cả khoảng dài (chuỗi ngày học, biểu đồ hoạt
//     động). Gộp ở máy chủ: 90 ngày là tối đa 90 dòng, thay vì hàng nghìn lượt ôn.
export function listRecentReviewLog(sinceISO) {
  return api.get(`/review-log?since=${encodeURIComponent(sinceISO)}`)
}

// `timeZone`: múi giờ của máy người học — mốc cắt ngày phải theo giờ địa phương, không phải UTC.
export function listReviewDays(sinceISO, timeZone) {
  const tz = timeZone ? `&tz=${encodeURIComponent(timeZone)}` : ''
  return api.get(`/review-log/daily?since=${encodeURIComponent(sinceISO)}${tz}`)
}

// Bình thường thời điểm ôn do server ghi. Chỉ khi ĐỒNG BỘ kết quả ôn lúc mất mạng mới gửi
// kèm `reviewedAt` (giờ ôn thật) — BE chấp nhận nếu trong 7 ngày gần nhất.
// Gắn với ĐÚNG MỘT đối tượng: `word_id` (từ vựng) hoặc `phrase_id` (câu giao tiếp) — BE từ chối
// nếu gửi cả hai hoặc không gửi cái nào.
// `source`: lượt ôn đến từ đâu — 'study' (tab Học, mặc định ở BE) | 'quiz' | 'spelling' | 'match' (Ghép thẻ).
// `answer_ms`, `wrong_answer`, `session_id`: dữ liệu cho lịch ôn thông minh (lib/reviewSignals.js) — chỉ
// có khi người học đang bật tính năng này; hàng đợi offline giữ nguyên chúng trong `entry`.
export function insertReviewLogEntry(
  { word_id, phrase_id, quality, direction, source, answer_ms, wrong_answer, session_id },
  { reviewedAt } = {},
) {
  const body = { quality, direction }
  if (source && source !== 'study') body.source = source
  if (word_id) body.word_id = word_id
  if (phrase_id) body.phrase_id = phrase_id
  if (reviewedAt) body.reviewed_at = reviewedAt
  if (answer_ms !== undefined) body.answer_ms = answer_ms
  if (wrong_answer) body.wrong_answer = wrong_answer
  if (session_id) body.session_id = session_id
  return api.post('/review-log', body)
}

// Số lượt chấm ở tab Học từ trước tới nay + ngưỡng mở lịch ôn riêng → { study_reviews, threshold }.
export function getReviewSummary() {
  return api.get('/review-log/summary')
}

// Toàn bộ nhật ký ôn của chính mình (để tải về) → { exported_at, reviews: [...] }.
export function exportReviewLog() {
  return api.get('/review-log/export')
}

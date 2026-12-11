// Dữ liệu phụ đi kèm mỗi lượt ôn, thu thập để sau này cải thiện "lịch ôn thông minh" (migration 030 ở
// tuvung-api). Hiện CHƯA có mô hình riêng nào chạy — lịch ôn vẫn dùng bộ tham số FSRS mặc định.
//
//   answer_ms    — bao lâu từ lúc thẻ/câu hỏi hiện ra tới lúc trả lời.
//   wrong_answer — đáp án sai đã chọn (Quiz) hoặc đã gõ (Chính tả).
//   session_id   — mã ngẫu nhiên của LẦN MỞ APP này (không gắn với tài khoản hay thiết bị).
//
// Người học tắt "Lịch ôn thông minh" trong Cài đặt → không gửi gì trong số này (BE cũng tự bỏ).

export const PERSONAL_THRESHOLD = 1000 // khớp PERSONAL_THRESHOLD ở reviewLog.service.js
export const MAX_ANSWER_MS = 3_600_000 // quá 1 giờ: chắc đã bỏ máy đi đâu đó — không có ý nghĩa
export const MAX_WRONG_ANSWER = 200

// uuid v4 — trình duyệt cũ không có crypto.randomUUID thì tự ghép từ crypto.getRandomValues.
function uuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  const b = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(b)
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256)
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export const SESSION_ID = uuid()

/** Các field gửi kèm lượt ôn; `enabled` = người học đang bật lịch ôn thông minh. */
export function reviewSignals({ answerMs, wrongAnswer } = {}, enabled = true) {
  if (!enabled) return {}
  const out = { session_id: SESSION_ID }
  if (Number.isFinite(answerMs) && answerMs >= 0 && answerMs <= MAX_ANSWER_MS) out.answer_ms = Math.round(answerMs)
  const wrong = typeof wrongAnswer === 'string' ? wrongAnswer.trim().slice(0, MAX_WRONG_ANSWER) : ''
  if (wrong) out.wrong_answer = wrong
  return out
}

/** Tiến độ gom dữ liệu cho lịch ôn riêng (chỉ để hiển thị). */
export function personalProgress(studyReviews, threshold = PERSONAL_THRESHOLD) {
  const count = Math.max(0, Number(studyReviews) || 0)
  return {
    count,
    threshold,
    percent: Math.min(100, Math.floor((count * 100) / threshold)),
    reached: count >= threshold,
  }
}

/** Nhật ký ôn (từ GET /review-log/export) → CSV; ô trông như công thức được thêm ' để Excel không chạy. */
export const EXPORT_COLUMNS = [
  'reviewed_at',
  'source',
  'direction',
  'quality',
  'answer_ms',
  'wrong_answer',
  'session_id',
  'word',
  'phrase',
]
export function reviewsToCsv(reviews) {
  const cell = (value) => {
    if (value === null || value === undefined) return ''
    let s = String(value)
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [EXPORT_COLUMNS.join(','), ...reviews.map((r) => EXPORT_COLUMNS.map((c) => cell(r[c])).join(','))].join('\r\n')
}

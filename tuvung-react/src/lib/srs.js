// Lịch ôn theo mô hình trí nhớ FSRS (xem fsrs.js). Thay cho SM-2 trước đây: SM-2 nhân khoảng ôn
// với một hệ số cố định, FSRS ước lượng khả năng còn nhớ theo thời gian thực đã trôi qua nên xếp
// lịch sát hơn — cùng mức nhớ ~90% mà ít lượt ôn hơn.
// quality: 0 = Quên, 1 = Khó, 2 = Tốt, 3 = Dễ
import i18n from '../i18n'
import { nextState } from './fsrs'

// Khoảng ôn tối đa: 100 năm — khớp giới hạn interval_days ở BE.
export const MAX_INTERVAL_DAYS = 36500
const DAY_MS = 24 * 60 * 60 * 1000
const AGAIN_STEP_MS = 10 * 60 * 1000 // "Quên": gặp lại sau 10 phút
const NEW_HARD_STEP_MS = 60 * 60 * 1000 // thẻ đang học mà "Khó": gặp lại sau 1 giờ

// Thẻ học từ thời SM-2 chưa có stability/difficulty: ước lượng từ trạng thái cũ để không phải học
// lại từ đầu. Khoảng ôn đang có xấp xỉ stability (SM-2 cũng nhắm ~90% nhớ); hệ số dễ 2,5 (mặc định)
// ứng với độ khó 5, 1,3 (thẻ hay quên nhất) ứng với 10.
export function legacyMemoryState(card) {
  if (!((card.repetitions || 0) > 0) || !card.last_reviewed_at) return null
  const ef = card.ease_factor || 2.5
  return {
    stability: Math.max(card.interval_days || 1, 1),
    difficulty: Math.min(Math.max(5 + ((2.5 - ef) * 5) / 1.2, 1), 10),
  }
}

function memoryState(card) {
  if (card.stability > 0 && card.difficulty >= 1) return { stability: card.stability, difficulty: card.difficulty }
  return legacyMemoryState(card)
}

// Số ngày (nguyên) từ lần ôn trước — 0 nghĩa là ôn lại trong ngày.
function elapsedDays(card, now) {
  const last = card.last_reviewed_at ? Date.parse(card.last_reviewed_at) : NaN
  return Number.isFinite(last) ? Math.max(0, Math.floor((now - last) / DAY_MS)) : 0
}

/**
 * Lịch ôn kế tiếp của 1 thẻ sau khi chấm `quality`.
 * card: { stability, difficulty, repetitions, last_reviewed_at, (ease_factor, interval_days cho thẻ cũ) }
 * Trả về các cột cần ghi + dueMs (bao lâu nữa đến hạn).
 */
export function computeNextInterval(card, quality, now = Date.now()) {
  const reps = card.repetitions || 0
  const state = memoryState(card)
  const { stability, difficulty } = nextState(state, state ? elapsedDays(card, now) : 0, quality + 1)

  // Quên: về lại trạng thái đang học, gặp lại sau 10 phút. Mô hình vẫn ghi nhận lần quên qua
  // stability mới (giảm mạnh), nên khoảng ôn sau khi nhớ lại sẽ ngắn hơn trước.
  if (quality === 0) return { stability, difficulty, interval_days: 0, repetitions: 0, dueMs: AGAIN_STEP_MS }
  // Thẻ đang học (mới hoặc vừa quên) mà "Khó": chưa chắc, gặp lại sau 1 giờ, vẫn là thẻ đang học.
  if (reps === 0 && quality === 1) {
    return { stability, difficulty, interval_days: 0, repetitions: 0, dueMs: NEW_HARD_STEP_MS }
  }
  const interval = Math.min(Math.max(Math.round(stability), 1), MAX_INTERVAL_DAYS)
  return { stability, difficulty, interval_days: interval, repetitions: reps + 1, dueMs: interval * DAY_MS }
}

// Nhãn khoảng thời gian tới lần ôn kế tiếp, theo ngôn ngữ giao diện (gọi lúc render).
export function formatInterval(word, quality, now = Date.now()) {
  const { dueMs } = computeNextInterval(word, quality, now)
  if (dueMs < 60 * 60 * 1000) return i18n.t('study:interval.minutes', { count: Math.round(dueMs / 60000) })
  if (dueMs < 24 * 60 * 60 * 1000) return i18n.t('study:interval.hours', { count: Math.round(dueMs / 3600000) })
  const days = Math.round(dueMs / 86400000)
  if (days < 30) return i18n.t('study:interval.days', { count: days })
  return i18n.t('study:interval.months', { count: Math.round(days / 30) })
}

// Tên cột SRS trên bảng `words` cho từng chiều học. 'recognition' (Anh→Việt, mặc định xưa
// nay) dùng các cột gốc; 'production' (Việt→Anh) dùng các cột hậu tố "_rev" (thêm bởi
// migration-reverse-direction.sql). computeNextInterval/formatInterval ở trên không cần biết
// gì về chuyện này — chúng chỉ đọc 1 "lát cắt" {stability, difficulty, repetitions, ...}, nên
// nơi gọi (StudyPanel, DataContext...) tự lấy đúng lát cắt qua getSrsState() rồi ghi lại đúng
// tên cột qua srsFieldNames() khi lưu.
export function srsFieldNames(direction) {
  if (direction === 'production') {
    return {
      ease_factor: 'ease_factor_rev',
      stability: 'stability_rev',
      difficulty: 'difficulty_rev',
      interval_days: 'interval_days_rev',
      repetitions: 'repetitions_rev',
      due_at: 'due_at_rev',
      last_reviewed_at: 'last_reviewed_at_rev',
    }
  }
  return {
    ease_factor: 'ease_factor',
    stability: 'stability',
    difficulty: 'difficulty',
    interval_days: 'interval_days',
    repetitions: 'repetitions',
    due_at: 'due_at',
    last_reviewed_at: 'last_reviewed_at',
  }
}

// Đọc lát cắt trạng thái SRS của 1 từ theo đúng chiều — dùng để truyền vào
// computeNextInterval/formatInterval mà không cần chúng biết chiều là gì.
export function getSrsState(word, direction) {
  const f = srsFieldNames(direction)
  return {
    stability: word[f.stability],
    difficulty: word[f.difficulty],
    ease_factor: word[f.ease_factor],
    interval_days: word[f.interval_days],
    repetitions: word[f.repetitions],
    last_reviewed_at: word[f.last_reviewed_at],
  }
}

export function shuffle(arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

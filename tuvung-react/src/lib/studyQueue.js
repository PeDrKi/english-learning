// Xây "kế hoạch học" cho tab Học — hàm thuần (không React/mạng) để test được từng luật.
//
// Thiết kế cho người chỉ học TRANH THỦ vài phút lúc rảnh:
//   • Phiên ngắn: mỗi phiên chỉ `sessionSize` thẻ, có điểm kết thúc rõ — mục tiêu nhỏ thì dễ
//     bắt đầu, và mỗi lần xong 1 phiên là 1 lần "hoàn thành" thay vì bỏ dở 1 hàng đợi dài.
//   • Giới hạn thẻ ÔN LẠI mỗi ngày (`reviewsPerDay`): nghỉ vài hôm quay lại không bị dồn hàng
//     trăm thẻ. Thẻ quá hạn LÂU NHẤT được ưu tiên; phần vượt giới hạn vẫn "đến hạn" nên tự xuất
//     hiện vào các ngày sau — không cần dời lịch gì trong database.
//   • Giới hạn từ MỚI mỗi ngày (`newCardsPerDay`) — như trước.
//   • Xen kẽ: cứ vài thẻ ôn lại chen 1 từ mới, để phiên nào cũng có cái mới mà vẫn ưu tiên ôn.

import { srsFieldNames } from './srs'
import { dateKey, getWordIdsIntroducedToday, isStudyReview } from './stats'
import { deckIdsForFilter } from './chapters'

export const SESSION_SIZES = [5, 10, 20]
// Khớp DEFAULTS của backend (tuvung-api/src/modules/settings/settings.js).
export const STUDY_DEFAULTS = {
  newCardsPerDay: 5,
  sessionSize: 10,
  dailyGoal: 20,
  reviewsPerDay: 100,
  reminderEnabled: false,
  reminderHour: 20,
}

const REVIEWS_PER_NEW = 3 // cứ 3 thẻ ôn lại thì chen 1 từ mới
export const SECONDS_PER_CARD = 10 // ước lượng để hiện "khoảng N phút"
const REQUEUE_GAP = 3 // thẻ "Quên" quay lại sau 3 thẻ khác
export const MAX_REQUEUES = 2 // mỗi thẻ quay lại tối đa 2 lần/phiên — phiên ngắn không thành vô tận

const itemKey = (wordId, direction) => `${wordId}|${direction || 'recognition'}`

// Số lượt ôn (mọi lần chấm thẻ) trong hôm nay — thước đo cho MỤC TIÊU NGÀY: tính công sức bỏ ra,
// nên thẻ "Quên" ôn lại trong phiên cũng được tính.
export function countReviewsToday(reviewLog, now = Date.now()) {
  const today = dateKey(now)
  return reviewLog.reduce((n, r) => (dateKey(r.reviewed_at) === today ? n + 1 : n), 0)
}

// Số THẺ ôn lại khác nhau (từ + chiều) đã làm hôm nay, không tính từ mới — để trừ vào giới hạn
// `reviewsPerDay`. Đếm theo thẻ chứ không theo lượt: 1 thẻ "Quên" ôn lại 3 lần vẫn chỉ là 1 thẻ.
function countReviewCardsToday(reviewLog, introducedTodayIds, now) {
  const today = dateKey(now)
  const seen = new Set()
  reviewLog.forEach((r) => {
    if (!isStudyReview(r) || dateKey(r.reviewed_at) !== today || introducedTodayIds.has(r.word_id)) return
    seen.add(itemKey(r.word_id, r.direction))
  })
  return seen.size
}

function interleave(reviews, news) {
  const out = []
  let n = 0
  reviews.forEach((item, i) => {
    out.push(item)
    if ((i + 1) % REVIEWS_PER_NEW === 0 && n < news.length) out.push(news[n++])
  })
  return [...out, ...news.slice(n)]
}

// Trả về:
//   session        — [{ id, direction }] các thẻ của PHIÊN này (tối đa sessionSize).
//   remainingToday — số thẻ còn lại hôm nay sau phiên này (trong giới hạn ngày).
//   newToday       — số từ mới đã/đang được đưa vào hôm nay; newSkipped — từ mới để dành hôm sau.
//   reviewDeferred — số thẻ ôn lại vượt giới hạn ngày, để dành các ngày sau.
// `ignoreReviewCap`: người học chủ động bấm "học thêm" sau khi đã đủ giới hạn.
export function buildStudyPlan({
  words,
  reviewLog,
  now = Date.now(),
  deckFilter = 'all',
  decks = [],
  tagFilter = 'all',
  directionFilter = 'all',
  newCardsPerDay = STUDY_DEFAULTS.newCardsPerDay,
  reviewsPerDay = STUDY_DEFAULTS.reviewsPerDay,
  sessionSize = STUDY_DEFAULTS.sessionSize,
  ignoreReviewCap = false,
}) {
  // Gom các "lượt ôn" (1 từ + 1 chiều) đến hạn cho 1 chiều cụ thể, áp bộ lọc chủ đề/nhãn.
  // Chiều 'production' (Việt→Anh) chỉ nhận từ đã học chiều nhận diện ít nhất 1 lần
  // (repetitions > 0) — không đưa thẳng 1 từ chưa từng thấy vào luyện "nhớ ra cách viết".
  // deckFilter có thể là 1 chủ đề hoặc cả 1 chương ('chapter:<id>'), xem lib/chapters.js.
  const deckIds = deckIdsForFilter(deckFilter, decks)
  function dueCandidates(direction) {
    const f = srsFieldNames(direction)
    let pool = words.filter((w) => new Date(w[f.due_at]).getTime() <= now)
    if (direction === 'production') pool = pool.filter((w) => (w.repetitions || 0) > 0)
    if (deckIds) pool = pool.filter((w) => deckIds.has(w.deck_id))
    if (tagFilter !== 'all')
      pool = pool.filter((w) => (w.tags || []).some((t) => t.toLowerCase() === tagFilter.toLowerCase()))
    return pool.map((w) => ({ word: w, direction, dueAt: new Date(w[f.due_at]).getTime() }))
  }

  const candidates =
    directionFilter === 'all'
      ? [...dueCandidates('recognition'), ...dueCandidates('production')]
      : dueCandidates(directionFilter)

  // Từ đã dùng suất "mới" trong hôm nay (kể cả khi bị chấm "Quên" và đến hạn lại cùng ngày)
  // không tranh suất mới lần nữa — coi như thẻ đang ôn. Chỉ chiều 'recognition' mới có khái
  // niệm "từ mới" (production luôn yêu cầu repetitions > 0 ở trên).
  const introducedTodayIds = getWordIdsIntroducedToday(reviewLog, words, now)
  const isReview = (c) => (c.word.repetitions || 0) > 0 || introducedTodayIds.has(c.word.id)

  // Thẻ ôn lại: quá hạn lâu nhất trước, cắt theo phần còn lại của giới hạn ngày.
  const reviewDue = candidates.filter(isReview).sort((a, b) => a.dueAt - b.dueAt)
  const reviewAllowance = ignoreReviewCap
    ? reviewDue.length
    : Math.max(0, reviewsPerDay - countReviewCardsToday(reviewLog, introducedTodayIds, now))
  const reviewAllowed = reviewDue.slice(0, reviewAllowance)

  // Từ mới: thêm trước học trước, cắt theo phần còn lại của giới hạn từ mới.
  const newDue = candidates
    .filter((c) => !isReview(c))
    .sort((a, b) => new Date(a.word.created_at) - new Date(b.word.created_at))
  const newAllowed = newDue.slice(0, Math.max(0, newCardsPerDay - introducedTodayIds.size))

  const today = interleave(reviewAllowed, newAllowed).map((c) => ({ id: c.word.id, direction: c.direction }))

  return {
    session: today.slice(0, sessionSize),
    remainingToday: Math.max(0, today.length - sessionSize),
    newToday: introducedTodayIds.size + newAllowed.length,
    newSkipped: newDue.length - newAllowed.length,
    reviewDeferred: reviewDue.length - reviewAllowed.length,
  }
}

// Số thẻ tab Học SẼ đưa ra trong hôm nay (đã áp giới hạn từ mới + thẻ ôn mỗi ngày, không bộ lọc).
// Huy hiệu ở tab Học và ô "Cần ôn hôm nay" ở Thống kê dùng đúng con số này: trước đây hai chỗ đó
// đếm MỌI thẻ đến hạn (kể cả từ chưa học và phần vượt giới hạn ngày) nên ghi 99+/122 trong khi tab
// Học chỉ cho học 95 — ba con số khác nhau cho cùng một câu hỏi "hôm nay còn bao nhiêu?".
//
// Cùng luật với buildStudyPlan nhưng chỉ ĐẾM (không dựng đối tượng, không sắp xếp): con số này
// tính lại sau mỗi lần chấm thẻ. Đo với 20.000 từ trên máy tính: gọi thẳng buildStudyPlan ~33ms mỗi
// lần, hàm này ~13ms — ngang cách đếm cũ (~12ms, chỉ đếm thẻ đến hạn). Test ngẫu nhiên ở
// studyQueue.test.js giữ hai hàm cho ra cùng con số.
export function countDueToday({
  words,
  reviewLog,
  newCardsPerDay = STUDY_DEFAULTS.newCardsPerDay,
  reviewsPerDay = STUDY_DEFAULTS.reviewsPerDay,
  now = Date.now(),
}) {
  const introducedTodayIds = getWordIdsIntroducedToday(reviewLog, words, now)
  let reviewDue = 0
  let newDue = 0
  for (const w of words) {
    const isReview = (w.repetitions || 0) > 0 || introducedTodayIds.has(w.id)
    if (Date.parse(w.due_at) <= now) {
      if (isReview) reviewDue += 1
      else newDue += 1
    }
    // Chiều Việt→Anh chỉ có ở từ đã học chiều Anh→Việt ít nhất 1 lần — luôn là thẻ ôn.
    if ((w.repetitions || 0) > 0 && Date.parse(w.due_at_rev) <= now) reviewDue += 1
  }
  const reviewAllowance = Math.max(0, reviewsPerDay - countReviewCardsToday(reviewLog, introducedTodayIds, now))
  const newAllowance = Math.max(0, newCardsPerDay - introducedTodayIds.size)
  return Math.min(reviewDue, reviewAllowance) + Math.min(newDue, newAllowance)
}

// Thẻ vừa chấm "Quên" (đang ở đầu hàng đợi) quay lại sau vài thẻ khác trong CÙNG phiên — nhắc lại
// ngay lúc trí nhớ còn "nóng" giúp nhớ được ngay, và phiên kết thúc bằng cảm giác "đã thuộc".
// Hàng đợi ngắn hơn khoảng cách thì đặt xuống cuối.
export function requeueForgotten(queue) {
  if (queue.length === 0) return queue
  const [head, ...rest] = queue
  const at = Math.min(REQUEUE_GAP, rest.length)
  return [...rest.slice(0, at), { ...head, requeues: (head.requeues || 0) + 1 }, ...rest.slice(at)]
}

// "khoảng N phút" cho 1 phiên — người học cần biết phiên này có vừa quãng rảnh của mình không.
export function estimateMinutes(cardCount) {
  return Math.max(1, Math.round((cardCount * SECONDS_PER_CARD) / 60))
}

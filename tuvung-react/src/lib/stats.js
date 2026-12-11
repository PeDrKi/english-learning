import i18n from '../i18n'

// Trạng thái học chia theo SỐ LẦN HỌC (`study_count`: mọi lượt ôn ở tab Học, Quiz, Chính tả, chiều
// nào cũng tính — máy chủ tự đếm): 0 = chưa học, 1–19 = đang học, từ 20 = đã học ('mastered').
// `null` = chưa có dòng tiến trình (từ nhóm chưa học lần nào) → 0.
export const LEARNED_STUDY_COUNT = 20

function dateKey(d) {
  const dt = new Date(d)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}
export { dateKey }

export function wordStatus(word) {
  const count = word.study_count || 0
  if (count === 0) return 'new'
  if (count >= LEARNED_STUDY_COUNT) return 'mastered'
  return 'learning'
}

export function computeMasteryBuckets(words) {
  const buckets = { new: 0, learning: 0, mastered: 0 }
  words.forEach((w) => {
    buckets[wordStatus(w)] += 1
  })
  return buckets
}

// Chuỗi ngày học liên tục — thiết kế cho người học tranh thủ, để lỡ 1 hôm không mất trắng:
//   • Ân hạn cho hôm nay: chưa học hôm nay nhưng hôm qua có học thì chuỗi vẫn còn.
//   • "Ngày nghỉ phép": 1 ngày KHÔNG học kẹp giữa 2 ngày có học được bỏ qua (không cộng vào
//     chuỗi, nhưng không làm đứt), tối đa 1 lần trong mỗi 7 ngày. Nghỉ 2 ngày liền thì chuỗi đứt.
// Chỉ cần 1 lượt ôn là tính ngày đó — ngưỡng thấp nhất có thể, vì có hôm chỉ có vài thẻ đến hạn.
export const STREAK_FREEZE_EVERY_DAYS = 7

// `reviewDays`: [{ day: 'YYYY-MM-DD', count }] — số lượt ôn theo từng ngày, do máy chủ gộp sẵn
// (GET /review-log/daily). Trước đây hàm này nhận nguyên danh sách từng lượt ôn rồi tự gộp, nhưng
// 90 ngày của một người học chăm là hàng nghìn dòng phải tải về mỗi lần mở app chỉ để đếm ngày.
//
// Trả về { streak, freezesUsed } — freezesUsed: số ngày nghỉ phép đã dùng trong chuỗi hiện tại.
export function computeStreakInfo(reviewDays, now = Date.now()) {
  if (reviewDays.length === 0) return { streak: 0, freezesUsed: 0 }
  const days = new Set(reviewDays.filter((d) => d.count > 0).map((d) => d.day))
  const cursor = new Date(now)
  if (!days.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1)

  let streak = 0
  let freezesUsed = 0
  let daysSinceFreeze = Infinity // số ngày đã lùi kể từ lần dùng nghỉ phép gần nhất
  for (;;) {
    if (days.has(dateKey(cursor))) {
      streak += 1
    } else {
      // Chỉ bắc cầu qua ĐÚNG 1 ngày trống, và chỉ khi ngày trước đó có học.
      const before = new Date(cursor)
      before.setDate(before.getDate() - 1)
      if (daysSinceFreeze < STREAK_FREEZE_EVERY_DAYS || !days.has(dateKey(before))) break
      freezesUsed += 1
      daysSinceFreeze = 0
    }
    cursor.setDate(cursor.getDate() - 1)
    daysSinceFreeze += 1
  }
  // Chuỗi phải có ít nhất 1 ngày học thật (không tính chuỗi chỉ gồm ngày nghỉ phép).
  return streak === 0 ? { streak: 0, freezesUsed: 0 } : { streak, freezesUsed }
}

export function computeStreak(reviewDays, now = Date.now()) {
  return computeStreakInfo(reviewDays, now).streak
}

// Nhãn thứ viết tắt theo ngôn ngữ giao diện (T2…CN / Mon…Sun); weekday theo Date.getDay() (0 = Chủ
// nhật). Dùng khoá dịch thay vì Intl vì Intl tiếng Việt cho "Th 2" — khác nhãn "T2" app vẫn dùng.
// Gọi lúc render để nhãn đổi theo ngôn ngữ.
export function weekdayLabel(weekday) {
  return i18n.t(`stats:weekdays.${weekday}`)
}

// Số lượt ôn theo từng ngày trong N ngày gần nhất (kể cả ngày = 0 lượt), thứ tự cũ → mới.
// `reviewDays`: xem computeStreakInfo().
export function computeDailyActivity(reviewDays, days = 7) {
  const counts = {}
  reviewDays.forEach((d) => {
    counts[d.day] = (counts[d.day] || 0) + d.count
  })

  const result = []
  const cursor = new Date()
  cursor.setDate(cursor.getDate() - (days - 1))
  for (let i = 0; i < days; i++) {
    const k = dateKey(cursor)
    const weekday = cursor.getDay()
    result.push({ key: k, weekday, label: weekdayLabel(weekday), count: counts[k] || 0 })
    cursor.setDate(cursor.getDate() + 1)
  }
  return result
}

export function computeQuizAccuracy(words) {
  const totals = words.reduce(
    (acc, w) => {
      acc.correct += w.quiz_correct || 0
      acc.wrong += w.quiz_wrong || 0
      return acc
    },
    { correct: 0, wrong: 0 },
  )
  const total = totals.correct + totals.wrong
  return { ...totals, total, pct: total ? Math.round((totals.correct / total) * 100) : null }
}

// Những từ bị trả lời sai nhiều nhất trong Quiz — dữ liệu đã được ghi sẵn (quiz_wrong) nhưng
// trước đây không hiện lại ở đâu cả. Chỉ tính từ đã sai ít nhất 1 lần. Thứ tự: số lần sai giảm
// dần, rồi tỉ lệ sai (để "sai 2/2 lần" đứng trước "sai 2/10 lần"), rồi theo chữ cái cho khỏi
// nhảy thứ tự giữa các lần render khi hai từ bằng điểm nhau.
export function computeTopMissedWords(words, limit = 5) {
  return words
    .filter((w) => (w.quiz_wrong || 0) > 0)
    .map((w) => {
      const wrong = w.quiz_wrong || 0
      const total = wrong + (w.quiz_correct || 0)
      return { id: w.id, word: w.word, meaning: w.meaning, wrong, total, pct: Math.round((wrong / total) * 100) }
    })
    .sort((a, b) => b.wrong - a.wrong || b.pct - a.pct || a.word.localeCompare(b.word))
    .slice(0, limit)
}

// Tập word_id đã được "giới thiệu" (học lần đầu) trong hôm nay.
// Heuristic: các word_id xuất hiện trong nhật ký hôm nay mà hiện tại repetitions <= 1
// (nghĩa là lần ôn gần đây nhất là lần đầu từ đó "tốt nghiệp" khỏi trạng thái mới).
// Trả về cả Set (không chỉ số lượng) để nơi gọi có thể loại các từ này khỏi việc tranh
// suất "từ mới" lần nữa trong ngày — VD từ bị chấm "Quên" (reset về mới) rồi đến hạn ôn
// lại ngay trong hôm nay vẫn nên được coi là đã dùng suất từ mới, không phải một từ mới khác.
// Lượt ôn TỪ VỰNG ở tab Học — chỉ những lượt này mới trừ vào giới hạn thẻ ôn / từ mới mỗi ngày.
// Lượt ở Quiz/Chính tả (source) và lượt ôn câu giao tiếp (không có word_id) vẫn tính vào mục tiêu
// ngày và chuỗi ngày, nhưng không được "ăn" suất của thẻ đang đến hạn. Dòng cũ không có source = tab Học.
export const isStudyReview = (r) => !!r.word_id && (!r.source || r.source === 'study')

export function getWordIdsIntroducedToday(reviewLog, words, now = Date.now()) {
  const todayKey = dateKey(now)
  const wordMap = new Map(words.map((w) => [w.id, w]))
  const seen = new Set()
  reviewLog.forEach((r) => {
    if (!isStudyReview(r) || dateKey(r.reviewed_at) !== todayKey) return
    const w = wordMap.get(r.word_id)
    if (w && (w.repetitions || 0) <= 1) seen.add(r.word_id)
  })
  return seen
}

// Số thẻ "mới" (chưa từng học thành công) đã được đưa vào phiên học hôm nay.
export function computeNewIntroducedToday(reviewLog, words) {
  return getWordIdsIntroducedToday(reviewLog, words).size
}

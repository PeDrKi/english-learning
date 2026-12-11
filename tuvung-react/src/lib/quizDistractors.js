import { shuffle } from './srs'

// Chọn đáp án nhiễu cho Quiz.
//
// Bản đầu lấy ngẫu nhiên nghĩa của từ bất kỳ. Hệ quả: rất nhiều câu loại trừ được mà KHÔNG cần
// biết từ — hỏi "mitigate" mà ba đáp án còn lại là "quả chuối / hạn chót / hàng xóm" thì người học
// chọn đúng nhờ loại trừ, và cái họ luyện được gần như bằng không.
//
// Nhiễu tốt là nhiễu "suýt đúng". Không có mô hình ngữ nghĩa ở client, nên chấm điểm bằng ba dấu
// hiệu rẻ mà thực dụng, cộng dồn:
//   +3  nghĩa dùng chung từ với đáp án đúng ("giảm nhẹ" ↔ "giảm bớt") — dấu hiệu gần nghĩa nhất
//   +2  cùng chủ đề (deck) — cùng ngữ cảnh thì dễ lẫn hơn
//   +1  chung ít nhất 1 nhãn
// Điểm bằng nhau thì xáo trộn, để mỗi lần làm lại không ra y hệt.
const SCORE_SHARED_MEANING_WORD = 3
const SCORE_SAME_DECK = 2
const SCORE_SHARED_TAG = 1

// Từ tiếng Việt quá phổ biến trong phần nghĩa — chung nhau mấy từ này không nói lên điều gì.
const STOP_WORDS = new Set([
  'là',
  'của',
  'và',
  'có',
  'không',
  'một',
  'người',
  'việc',
  'cái',
  'sự',
  'được',
  'cho',
  'với',
  'trong',
  'khi',
  'làm',
  'bị',
  'đã',
  'rất',
  'hay',
  'thì',
  'ra',
  'đi',
  'lại',
  'nhiều',
  'ít',
  'to',
  'nhỏ',
])

function meaningWords(meaning) {
  return new Set(
    (meaning || '')
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 1 && !STOP_WORDS.has(w)),
  )
}

/**
 * Trả về tối đa `count` từ dùng làm đáp án nhiễu cho `word`, lấy trong `pool`.
 *
 * Luôn bỏ chính nó và bỏ những từ TRÙNG NGHĨA (hai nút hiện chữ y hệt nhau thì câu hỏi hỏng).
 * Nếu không đủ nghĩa khác nhau (bộ từ còn ít), lấp nốt bằng các từ còn lại — thà trùng chữ còn hơn
 * thiếu đáp án; việc chấm đúng/sai vẫn so bằng id nên không bao giờ nhầm.
 */
export function pickDistractors(word, pool, count = 3) {
  const correctWords = meaningWords(word.meaning)
  const tags = new Set((word.tags || []).map((t) => t.toLowerCase()))

  const score = (x) => {
    let s = 0
    const xs = meaningWords(x.meaning)
    for (const w of xs) {
      if (correctWords.has(w)) {
        s += SCORE_SHARED_MEANING_WORD
        break
      }
    }
    if (word.deck_id && x.deck_id === word.deck_id) s += SCORE_SAME_DECK
    if ((x.tags || []).some((t) => tags.has(t.toLowerCase()))) s += SCORE_SHARED_TAG
    return s
  }

  const candidates = shuffle(pool.filter((x) => x.id !== word.id))
    .map((x) => ({ x, s: score(x) }))
    .sort((a, b) => b.s - a.s)
    .map((item) => item.x)

  const seenMeanings = new Set([(word.meaning || '').trim().toLowerCase()])
  const picked = []
  for (const x of candidates) {
    const key = (x.meaning || '').trim().toLowerCase()
    if (seenMeanings.has(key)) continue
    seenMeanings.add(key)
    picked.push(x)
    if (picked.length === count) return picked
  }
  const usedIds = new Set(picked.map((x) => x.id))
  for (const x of candidates) {
    if (picked.length === count) break
    if (!usedIds.has(x.id)) picked.push(x)
  }
  return picked
}

// Chọn `n` từ để hỏi. Trước đây chọn ngẫu nhiên hoàn toàn — vài phút quiz hay rơi vào những từ đã
// thuộc làu. Nay khoảng một nửa số câu dành cho từ "yếu": hay sai ở quiz, từng quên nhiều lần, hoặc
// đang đến hạn ôn; phần còn lại vẫn ngẫu nhiên để quiz không biến thành toàn câu khó. Không đủ từ
// yếu thì lấp bằng từ ngẫu nhiên.
export function isWeakWord(w, now = Date.now()) {
  if ((w.quiz_wrong || 0) > (w.quiz_correct || 0)) return true
  if ((w.lapses || 0) >= 2) return true
  return (w.repetitions || 0) > 0 && new Date(w.due_at).getTime() <= now
}

export function pickQuizTargets(pool, n, now = Date.now()) {
  const weak = shuffle(pool.filter((w) => isWeakWord(w, now)))
  const fromWeak = weak.slice(0, Math.ceil(n / 2))
  const taken = new Set(fromWeak.map((w) => w.id))
  const rest = shuffle(pool.filter((w) => !taken.has(w.id))).slice(0, n - fromWeak.length)
  return shuffle([...fromWeak, ...rest])
}

// Trò "Ghép thẻ": ghép từ tiếng Anh với nghĩa của nó. Mỗi ván 6 cặp; chọn tổng 6–30 cặp thì chơi nối
// tiếp nhiều ván. Phần này là hàm thuần (chọn từ, chia ván, trộn thẻ, tính sao) — giao diện ở
// components/MatchPanel.jsx.
import { shuffle } from './srs'

export const PAIRS_PER_ROUND = 6
export const TOTAL_OPTIONS = [6, 12, 18, 24, 30]
export const MODES = ['vi', 'en'] // ghép với nghĩa tiếng Việt / nghĩa tiếng Anh
export const SOURCES = ['random', 'weak', 'due'] // tất cả (ngẫu nhiên) / từ hay quên / đến hạn hôm nay

/** Nghĩa dùng để ghép theo kiểu đã chọn ('' nếu từ không có). */
export const meaningOf = (word, mode) => String((mode === 'en' ? word.meaning_en : word.meaning) || '').trim()

// "Từ hay quên": sai quiz nhiều hơn đúng, hoặc đã quên ở tab Học từ 2 lần trở lên.
export const isForgetful = (w) => (w.quiz_wrong || 0) > (w.quiz_correct || 0) || (w.lapses || 0) >= 2
// Đến hạn ôn (chiều Anh→Việt) — chỉ từ đã học ít nhất 1 lần.
export const isDue = (w, now = Date.now()) => (w.repetitions || 0) > 0 && Date.parse(w.due_at) <= now

/** Từ ghép được theo nguồn + kiểu ghép (phải có nghĩa tương ứng). */
export function candidateWords(words, { source = 'random', mode = 'vi', now = Date.now() } = {}) {
  return words.filter(
    (w) =>
      w.word?.trim() &&
      meaningOf(w, mode) &&
      (source === 'weak' ? isForgetful(w) : source === 'due' ? isDue(w, now) : true),
  )
}

/**
 * Chia các từ thành từng ván (≤ 6 cặp). Trong MỘT ván không được có 2 từ trùng chữ hay 2 nghĩa trùng
 * nhau — nếu không người chơi không biết thẻ nghĩa nào là của từ nào. Từ "đụng hàng" được dời sang ván
 * sau (hoặc ván mới).
 */
export function buildRounds(words, mode, perRound = PAIRS_PER_ROUND) {
  const rounds = []
  for (const w of words) {
    const wordKey = w.word.trim().toLowerCase()
    const meaningKey = meaningOf(w, mode).toLowerCase()
    let round = rounds.find(
      (r) => r.words.length < perRound && !r.wordKeys.has(wordKey) && !r.meaningKeys.has(meaningKey),
    )
    if (!round) {
      round = { words: [], wordKeys: new Set(), meaningKeys: new Set() }
      rounds.push(round)
    }
    round.words.push(w)
    round.wordKeys.add(wordKey)
    round.meaningKeys.add(meaningKey)
  }
  return rounds.map((r) => r.words)
}

/** Thẻ của một ván, đã trộn: mỗi từ một thẻ "từ" và một thẻ "nghĩa", cùng `pairId` (= id của từ). */
export function roundTiles(roundWords, mode) {
  return shuffle(
    roundWords.flatMap((w) => [
      { key: `w:${w.id}`, side: 'word', pairId: w.id, text: w.word.trim() },
      { key: `m:${w.id}`, side: 'meaning', pairId: w.id, text: meaningOf(w, mode) },
    ]),
  )
}

/** Chọn tối đa `total` từ ngẫu nhiên rồi chia ván. */
export function newGame(candidates, total, mode) {
  return buildRounds(shuffle(candidates).slice(0, total), mode)
}

/** Sao: không lỗi = 3, tối đa 2 lỗi = 2, còn lại = 1. */
export const starsFor = (errors) => (errors === 0 ? 3 : errors <= 2 ? 2 : 1)

/** "1:05" */
export function formatTime(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// Kỷ lục thời gian — chỉ lưu trên máy này, theo kiểu ghép + số cặp.
const bestKey = (mode, total) => `tuvung-match-best-${mode}-${total}`
export function readBest(mode, total) {
  try {
    const v = Number(localStorage.getItem(bestKey(mode, total)))
    return v > 0 ? v : null
  } catch {
    return null
  }
}
/** Ghi kỷ lục nếu nhanh hơn; trả về true nếu là kỷ lục mới. */
export function saveBest(mode, total, ms) {
  const best = readBest(mode, total)
  if (best !== null && best <= ms) return false
  try {
    localStorage.setItem(bestKey(mode, total), String(Math.round(ms)))
  } catch {
    // không lưu được thì thôi
  }
  return true
}

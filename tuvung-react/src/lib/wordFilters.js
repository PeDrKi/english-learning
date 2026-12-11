import { POS_CODES } from './partsOfSpeech'
import { isLeech } from './leech'
import { wordStatus } from './stats'
import { hasTag, HARD_TAG } from './tags'

// Bộ lọc thêm cho danh sách từ (ngoài tìm kiếm, chủ đề, nhãn). Mỗi bộ có giá trị 'all' = không lọc.
export const STATUS_FILTERS = ['new', 'learning', 'mastered', 'due', 'hard']
export const ADDED_FILTERS = ['today', '7d', '30d']
export const MISSING_FILTERS = ['ipa', 'example', 'pos']
export const SORTS = ['newest', 'oldest', 'az', 'za', 'forgotten', 'due']
export const DEFAULT_SORT = 'newest'

const DAY_MS = 24 * 60 * 60 * 1000

// Đến hạn ôn = đã học ít nhất 1 lần và có chiều (Anh→Việt hoặc Việt→Anh) đã tới hạn. Từ chưa học
// không tính, vì chúng luôn "tới hạn" ngay từ lúc thêm.
function isDue(w, now) {
  if (!w.repetitions) return false
  return Date.parse(w.due_at) <= now || Date.parse(w.due_at_rev) <= now
}

export function matchesStatus(w, status, now = Date.now()) {
  switch (status) {
    case 'due':
      return isDue(w, now)
    case 'hard':
      return hasTag(w.tags, HARD_TAG) || isLeech(w)
    case 'new':
    case 'learning':
    case 'mastered':
      return wordStatus(w) === status
    default:
      return true
  }
}

// Từ vừa thêm lúc mất mạng chưa có created_at từ máy chủ → coi như vừa thêm.
export function matchesAdded(w, added, now = Date.now()) {
  if (added === 'all') return true
  const at = w.created_at ? Date.parse(w.created_at) : now
  if (added === 'today') {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    return at >= start.getTime()
  }
  const days = added === '7d' ? 7 : added === '30d' ? 30 : null
  return days === null || at >= now - days * DAY_MS
}

export function matchesMissing(w, missing) {
  switch (missing) {
    case 'ipa':
      return !w.ipa?.trim()
    case 'example':
      return !w.example?.trim()
    case 'pos':
      return !w.pos?.length
    default:
      return true
  }
}

export function matchesPos(w, pos) {
  return pos === 'all' || (w.pos || []).includes(pos)
}

// Các từ loại người dùng đã dùng, theo thứ tự chuẩn — dropdown chỉ hiện loại có từ.
export function usedPos(words) {
  const used = new Set()
  for (const w of words) for (const p of w.pos || []) used.add(p)
  return POS_CODES.filter((p) => used.has(p))
}

const byWord = (a, b) => a.word.localeCompare(b.word, 'en', { sensitivity: 'base' })

// `list` đang theo thứ tự mới thêm trước (thứ tự máy chủ trả về) → 'newest' giữ nguyên.
export function sortWords(list, sort, now = Date.now()) {
  switch (sort) {
    case 'oldest':
      return [...list].reverse()
    case 'az':
      return [...list].sort(byWord)
    case 'za':
      return [...list].sort((a, b) => byWord(b, a))
    case 'forgotten':
      return [...list].sort((a, b) => (b.lapses || 0) - (a.lapses || 0) || (b.quiz_wrong || 0) - (a.quiz_wrong || 0))
    case 'due': {
      // Từ đã học xếp theo hạn ôn gần nhất (chiều nào tới trước tính chiều đó); từ chưa học xuống cuối.
      const dueAt = (w) =>
        w.repetitions ? Math.min(Date.parse(w.due_at) || now, Date.parse(w.due_at_rev) || now) : Infinity
      return [...list].sort((a, b) => dueAt(a) - dueAt(b))
    }
    default:
      return list
  }
}

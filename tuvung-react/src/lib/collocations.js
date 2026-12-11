import { LIMITS } from './limits'

// Collocation: giới từ cố định ("rely on") và mẫu động từ ("prevent sb from V-ing"). Hàm thuần dùng
// chung cho trang Collocations, bài luyện và phần sao lưu — tách khỏi component để test riêng.

// Thứ tự = thứ tự tab. Khớp COLLOCATION_KINDS ở tuvung-api (migration 028).
export const KINDS = [
  'phrasal_verb', // Verb + Particle: give up
  'prepositional_verb', // Verb + Preposition: depend on
  'phrasal_prepositional_verb', // Verb + Particle + Preposition: put up with
  'adjective_prep', // Adjective + Preposition: interested in
  'noun_prep', // Noun + Preposition: reason for
  'verb_noun', // Verb + Noun: make a decision
]
// Loại "Mẫu động từ" (verb_pattern) đã bỏ khỏi app: dòng cũ còn trong DB bị ẩn, file sao lưu có
// mục loại này thì bỏ qua (tính vào số mục bị bỏ qua).

// Ký hiệu thống nhất trong khuôn mẫu — hiện làm gợi ý trong form.
export const NOTATION = ['sb', 'sth', 'V-ing', 'to-V', 'V', 'that + clause']

// "in, at; on" → ['in', 'at', 'on']: tách theo dấu phẩy/chấm phẩy/xuống dòng, bỏ ô trống và mục
// trùng (không phân biệt hoa/thường), cắt theo giới hạn của BE.
export function parseMistakes(input) {
  const list = Array.isArray(input) ? input : String(input ?? '').split(/[,;\n]/)
  const seen = new Set()
  const out = []
  for (const raw of list) {
    if (typeof raw !== 'string') continue
    const m = raw.trim()
    const key = m.toLowerCase()
    if (!m || m.length > LIMITS.collocationMistake || seen.has(key)) continue
    seen.add(key)
    out.push(m)
    if (out.length === LIMITS.collocationMistakes) break
  }
  return out
}

export const formatMistakes = (mistakes) => (mistakes || []).join(', ')

// Dạng đầy đủ mặc định khi người dùng để trống ô "Cấu trúc": "rely" + "on" → "rely on".
// Verb + Noun: phần cần nhớ là ĐỘNG TỪ, đứng trước danh từ ("make" + "a decision").
export const defaultPattern = (headword, answer, kind) =>
  (kind === 'verb_noun' ? [answer.trim(), headword.trim()] : [headword.trim(), answer.trim()]).filter(Boolean).join(' ')

// Dạng SAI để hiện cho người học: thay phần cần nhớ trong dạng đầy đủ bằng lỗi hay gặp
// ("make a decision" + "do" → "do a decision"); không thay được thì ghép "từ gốc + lỗi".
export function wrongForm(c, mistake) {
  const pattern = c.pattern || ''
  const at = pattern.toLowerCase().indexOf((c.answer || '').toLowerCase())
  if (c.answer && at !== -1) return pattern.slice(0, at) + mistake + pattern.slice(at + c.answer.length)
  return `${c.headword} ${mistake}`
}

// Đáp án trùng một dạng sai → bài luyện sẽ có 2 đáp án đúng; BE cũng chặn (answer_in_mistakes).
export function answerInMistakes(answer, mistakes) {
  const key = answer.trim().toLowerCase()
  return key !== '' && mistakes.some((m) => m.toLowerCase() === key)
}

// Dữ liệu form → body gửi BE (đã trim, điền dạng đầy đủ mặc định, chỉ giữ nhóm mẫu cho mẫu động từ).
export function toPayload(form) {
  const headword = form.headword.trim()
  const answer = form.answer.trim()
  return {
    kind: form.kind,
    headword,
    answer,
    pattern: form.pattern.trim() || defaultPattern(headword, answer, form.kind),
    pattern_group: '',
    mistakes: parseMistakes(form.mistakes),
    meaning: form.meaning.trim(),
    usage_context: form.usage_context.trim(),
    example: form.example.trim(),
    deck_id: form.deck_id || null,
  }
}

export function matchesSearch(c, query) {
  const q = query.toLowerCase().trim()
  if (!q) return true
  return [c.pattern, c.headword, c.meaning, c.usage_context, c.example, c.pattern_group]
    .filter(Boolean)
    .some((s) => s.toLowerCase().includes(q))
}

// Khoá chống trùng khi thêm bộ có sẵn / nhập file: cùng loại + cùng dạng đầy đủ.
export const collocationKey = (c) => `${c.kind}\u0000${(c.pattern || '').trim().toLowerCase()}`

// Một collocation → dạng trong file sao lưu: chủ đề ghi bằng TÊN (như từ vựng) để nhập được sang
// tài khoản khác; không kèm id/tiến trình học.
export function exportCollocation(c, deckNameById) {
  return {
    kind: c.kind,
    headword: c.headword,
    pattern: c.pattern,
    answer: c.answer,
    pattern_group: c.pattern_group || '',
    mistakes: c.mistakes || [],
    meaning: c.meaning,
    usage_context: c.usage_context || '',
    example: c.example || '',
    deck: c.deck_id ? deckNameById.get(c.deck_id) || '' : '',
  }
}

const str = (v, max) => (typeof v === 'string' ? v.trim() : '').slice(0, max)

// Mục `collocations` của file sao lưu → các dòng hợp lệ (kèm tên chủ đề `deck`). Dòng thiếu trường
// bắt buộc, sai loại hoặc có đáp án trùng dạng sai bị BỎ (không làm hỏng cả file). File cũ không có
// mục này → [].
// File sao lưu cũ (trước migration 028) dùng loại `dependent_prep` gộp động/tính/danh từ + giới từ —
// chia lại theo đúng luật của migration: "be …" → tính từ, "a/an/the …" → danh từ, còn lại → động từ.
export function upgradeLegacyKind(kind, pattern = '') {
  if (kind !== 'dependent_prep') return kind
  const p = pattern.trim().toLowerCase()
  if (p.startsWith('be ')) return 'adjective_prep'
  if (/^(a|an|the) /.test(p)) return 'noun_prep'
  return 'prepositional_verb'
}

export function parseCollocationRows(list) {
  if (!Array.isArray(list)) return []
  const rows = []
  for (const item of list) {
    const raw = item && typeof item === 'object' ? { ...item, kind: upgradeLegacyKind(item.kind, item.pattern) } : item
    if (!raw || typeof raw !== 'object' || !KINDS.includes(raw.kind)) continue
    const headword = str(raw.headword, LIMITS.collocationHeadword)
    const answer = str(raw.answer, LIMITS.collocationAnswer)
    const meaning = str(raw.meaning, LIMITS.phraseMeaning)
    if (!headword || !answer || !meaning) continue
    const mistakes = parseMistakes(raw.mistakes)
    if (answerInMistakes(answer, mistakes)) continue
    rows.push({
      kind: raw.kind,
      headword,
      answer,
      pattern: str(raw.pattern, LIMITS.collocationPattern) || defaultPattern(headword, answer, raw.kind),
      pattern_group: '',
      mistakes,
      meaning,
      usage_context: str(raw.usage_context, LIMITS.usageContext),
      example: str(raw.example, LIMITS.phraseExample),
      deck: str(raw.deck, LIMITS.deckName),
    })
  }
  return rows
}

// Tiện ích cho trang "Đọc & ghi chú" (ReadingPanel): lấy câu chứa đoạn được bôi đen, và cắt văn
// bản thành các khúc để tô màu những chỗ đã ghi chú.

export const NOTE_TYPES = ['word', 'grammar', 'phrase']
export const MAX_NOTE_TEXT = 500

/**
 * Câu chứa vị trí [start, end) trong `text` — làm câu ví dụ cho ghi chú, đúng ngữ cảnh người học
 * vừa đọc. Ranh giới câu: dấu . ! ? (kèm khoảng trắng phía sau) hoặc xuống dòng. Hội thoại kiểu
 * "A: ...\nB: ..." vì vậy lấy đúng một lượt lời.
 */
export function sentenceAround(text, start, end = start) {
  if (!text) return ''
  const s = Math.max(0, Math.min(start, text.length))
  const e = Math.max(s, Math.min(end, text.length))
  let from = 0
  for (let i = s - 1; i >= 0; i--) {
    const ch = text[i]
    if (ch === '\n' || (/\s/.test(ch) && /[.!?]/.test(text[i - 1] ?? ''))) {
      from = i + 1
      break
    }
  }
  let to = text.length
  for (let i = e; i < text.length; i++) {
    const ch = text[i]
    if (ch === '\n') {
      to = i
      break
    }
    if (/[.!?]/.test(ch) && (i + 1 === text.length || /\s/.test(text[i + 1]))) {
      to = i + 1
      break
    }
  }
  return text.slice(from, to).trim()
}

/** Gọn đoạn bôi đen: bỏ khoảng trắng thừa/xuống dòng ở giữa, bỏ dấu câu dính ở hai đầu. */
export function cleanSelection(raw) {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s"'“”‘’(«[,;:]+|[\s"'“”‘’)»\],;:]+$/g, '')
    .trim()
}

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Cắt `text` thành [{ start, text, note? }] — khúc có `note` là chỗ khớp với ghi chú đó (không phân biệt
 * hoa/thường). Ghi chú dài được ưu tiên (cụm "take off" thắng từ "take"); hai chỗ khớp chồng lên
 * nhau thì giữ chỗ đến trước. Từ đơn chỉ khớp nguyên từ ("art" không tô trong "start").
 */
export function highlightSegments(text, notes) {
  if (!text) return []
  const ranges = []
  const sorted = [...notes].filter((n) => n.text?.trim()).sort((a, b) => b.text.length - a.text.length)
  for (const note of sorted) {
    const needle = note.text.trim()
    const wordy = /^\w/.test(needle) && /\w$/.test(needle)
    const re = new RegExp(wordy ? `\\b${escapeRegExp(needle)}\\b` : escapeRegExp(needle), 'gi')
    for (const m of text.matchAll(re)) {
      const start = m.index
      const end = start + m[0].length
      if (ranges.some((r) => start < r.end && end > r.start)) continue
      ranges.push({ start, end, note })
    }
  }
  ranges.sort((a, b) => a.start - b.start)
  const out = []
  let pos = 0
  for (const r of ranges) {
    if (r.start > pos) out.push({ start: pos, text: text.slice(pos, r.start) })
    out.push({ start: r.start, text: text.slice(r.start, r.end), note: r.note })
    pos = r.end
  }
  if (pos < text.length) out.push({ start: pos, text: text.slice(pos) })
  return out
}

/**
 * Chia bài dài thành các đoạn (khối cách nhau bởi dòng trống) — mỗi đoạn một ô bản dịch.
 * Trả về [{ start, text }] với `start` là vị trí trong `text` gốc, để bôi đen trong đoạn vẫn ra
 * đúng vị trí trong cả bài. Hội thoại "A: …\nB: …" không có dòng trống nên là một đoạn.
 */
export function splitParagraphs(text) {
  const out = []
  if (!text) return out
  const re = /\n[ \t]*\n\s*/g
  let pos = 0
  for (const m of text.matchAll(re)) {
    if (text.slice(pos, m.index).trim()) out.push({ start: pos, text: text.slice(pos, m.index) })
    pos = m.index + m[0].length
  }
  if (text.slice(pos).trim()) out.push({ start: pos, text: text.slice(pos) })
  return out
}

/**
 * Tách tiếp các khúc KHÔNG phải ghi chú thành từng từ: từ nằm trong `unknown` (chữ thường) được đánh
 * dấu `unknown: true` để tô "chưa có trong Sổ từ". Khúc ghi chú giữ nguyên.
 */
export function markUnknownWords(segments, unknown) {
  if (!unknown?.size) return segments
  const out = []
  for (const seg of segments) {
    if (seg.note) {
      out.push(seg)
      continue
    }
    let pos = 0
    for (const m of seg.text.matchAll(/[A-Za-z][A-Za-z'-]*/g)) {
      const word = m[0].toLowerCase().replace(/^['-]+|['-]+$/g, '')
      if (!unknown.has(word)) continue
      if (m.index > pos) out.push({ start: seg.start + pos, text: seg.text.slice(pos, m.index) })
      out.push({ start: seg.start + m.index, text: m[0], unknown: true })
      pos = m.index + m[0].length
    }
    if (pos < seg.text.length) out.push({ start: seg.start + pos, text: seg.text.slice(pos) })
  }
  return out
}

/** Tiêu đề hiển thị: tiêu đề đã đặt, hoặc vài chữ đầu của văn bản. */
export function readingLabel(reading, fallback) {
  const title = reading.title?.trim()
  if (title) return title
  const first = (reading.content || '').replace(/\s+/g, ' ').trim()
  if (!first) return fallback
  return first.length > 48 ? `${first.slice(0, 48)}…` : first
}

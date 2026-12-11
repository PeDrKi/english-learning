// Đề xuất sửa bài đọc (migration 034): các trường ghi chú và cách hiện "Hiện tại → Đề xuất".
export const NOTE_FIELDS = ['type', 'text', 'meaning', 'explanation', 'example']

// Các dòng "Hiện tại → Đề xuất" của một đề xuất bài đọc.
export function readingDiffRows(s) {
  if (s.kind === 'add_note') {
    return NOTE_FIELDS.filter((f) => s.proposed?.[f]).map((f) => ({ field: f, before: '', after: s.proposed[f] }))
  }
  if (s.kind === 'edit_note') {
    const before = s.current ?? s.base ?? {}
    return Object.keys(s.proposed ?? {}).map((f) => ({ field: f, before: before[f] ?? '', after: s.proposed[f] }))
  }
  if (s.kind === 'translation') {
    return [{ field: 'translation', before: (s.current ?? s.base)?.text ?? '', after: s.proposed?.text ?? '' }]
  }
  return [{ field: 'typo', before: s.proposed?.find ?? '', after: s.proposed?.replace ?? '' }]
}

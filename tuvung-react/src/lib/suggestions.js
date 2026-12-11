// Hàm thuần cho đề xuất chỉnh sửa (giai đoạn 3 cộng đồng) — dùng chung cho form đề xuất và hàng
// chờ duyệt. Trường phải khớp SUGGESTION_FIELDS ở tuvung-api/src/modules/community/community.schemas.js.
export const SUGGESTION_FIELDS = ['word', 'meaning', 'meaning_en', 'example', 'ipa']

// Form → `proposed` gửi BE: trim; với đề xuất SỬA chỉ giữ trường khác bản hiện tại (rỗng → null =
// không có gì để đề xuất).
export function buildProposed(form, current = null) {
  const out = {}
  for (const f of SUGGESTION_FIELDS) {
    const v = (form[f] ?? '').trim()
    if (current ? v !== (current[f] ?? '') : v !== '') out[f] = v
  }
  return Object.keys(out).length > 0 ? out : null
}

// Các dòng để so sánh bản cũ / bản đề xuất: [{ field, before, after }] — chỉ trường thay đổi
// (đề xuất sửa), mọi trường có nội dung (thêm từ), hoặc mọi trường hiện tại (xoá từ).
export function diffRows(s) {
  const before = s.current ?? s.base ?? {}
  if (s.kind === 'add') {
    return SUGGESTION_FIELDS.filter((f) => s.proposed?.[f]).map((f) => ({ field: f, before: '', after: s.proposed[f] }))
  }
  if (s.kind === 'delete') {
    return SUGGESTION_FIELDS.filter((f) => before[f]).map((f) => ({ field: f, before: before[f], after: '' }))
  }
  return SUGGESTION_FIELDS.filter((f) => s.proposed?.[f] !== undefined).map((f) => ({
    field: f,
    before: before[f] ?? '',
    after: s.proposed[f],
  }))
}

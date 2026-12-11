import i18n from '../i18n'

// Mã từ loại — PHẢI khớp với POS_CODES ở tuvung-api (words.schemas.js) và migration 015.
// Tên hiển thị nằm ở file dịch (words:pos.<mã>); mã là DỮ LIỆU, xuất/nhập file giữ nguyên mã.
export const POS_CODES = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'preposition',
  'conjunction',
  'interjection',
  'determiner',
  'article',
  'numeral',
  'auxiliary',
  'modal',
  'phrasal_verb',
  'idiom',
  'abbreviation',
  'prefix',
  'suffix',
]

// 8 từ loại chính luôn hiện trong form; các loại còn lại nằm sau nút "Loại khác" cho gọn trên điện thoại.
export const COMMON_POS = POS_CODES.slice(0, 8)

const KNOWN = new Set(POS_CODES)

// Tên từ loại → mã: nhận mã, tên tiếng Anh (cả dạng viết tắt quen dùng) và tên tiếng Việt, không
// phân biệt hoa/thường — để file CSV gõ tay "danh từ; động từ" hay "n, v" vẫn nhập được.
const ALIASES = {
  n: 'noun',
  'danh từ': 'noun',
  v: 'verb',
  'động từ': 'verb',
  adj: 'adjective',
  'tính từ': 'adjective',
  adv: 'adverb',
  'trạng từ': 'adverb',
  'phó từ': 'adverb',
  pron: 'pronoun',
  'đại từ': 'pronoun',
  prep: 'preposition',
  'giới từ': 'preposition',
  conj: 'conjunction',
  'liên từ': 'conjunction',
  interj: 'interjection',
  exclamation: 'interjection',
  'thán từ': 'interjection',
  det: 'determiner',
  'từ hạn định': 'determiner',
  art: 'article',
  'mạo từ': 'article',
  num: 'numeral',
  number: 'numeral',
  'số từ': 'numeral',
  aux: 'auxiliary',
  'auxiliary verb': 'auxiliary',
  'trợ động từ': 'auxiliary',
  'modal verb': 'modal',
  'động từ khuyết thiếu': 'modal',
  'phrasal verb': 'phrasal_verb',
  'cụm động từ': 'phrasal_verb',
  'thành ngữ': 'idiom',
  abbr: 'abbreviation',
  'từ viết tắt': 'abbreviation',
  'tiền tố': 'prefix',
  'hậu tố': 'suffix',
}

export function toPosCode(value) {
  const key = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\.$/, '')
  if (KNOWN.has(key)) return key
  if (KNOWN.has(key.replace(/[\s-]+/g, '_'))) return key.replace(/[\s-]+/g, '_')
  return ALIASES[key] || null
}

// Danh sách (mảng hoặc chuỗi phân cách ; hoặc ,) → mảng mã hợp lệ, bỏ trùng, giữ thứ tự; tên lạ bị bỏ.
export function sanitizePos(value) {
  const list = Array.isArray(value) ? value : String(value ?? '').split(/[;,]/)
  return [...new Set(list.map(toPosCode).filter(Boolean))]
}

// Sắp theo thứ tự chuẩn của POS_CODES (không theo thứ tự bấm) để mọi nơi hiện giống nhau.
export function sortPos(list) {
  return POS_CODES.filter((code) => list.includes(code))
}

export function posLabel(code) {
  return i18n.t(`words:pos.${code}`)
}

// "danh từ · động từ" — chuỗi rỗng khi chưa chọn.
export function formatPos(list) {
  return sortPos(list || [])
    .map(posLabel)
    .join(' · ')
}

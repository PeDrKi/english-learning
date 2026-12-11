// Bài luyện collocation tạo tự động từ dữ liệu — hàm thuần để test riêng.
//
// Một câu hỏi = "điền phần còn thiếu": nếu câu ví dụ chứa đúng phần cần nhớ ("You can rely ON me")
// thì đục lỗ ngay trong câu đó (ngữ cảnh thật); không thì hỏi theo khuôn "rely ___". Đáp án nhiễu
// lấy TRƯỚC TIÊN từ "lỗi hay gặp" của chính mục đó (đúng chỗ người học hay sai), thiếu thì bù bằng
// phần cần nhớ của các mục khác cùng loại.

export const OPTION_COUNT = 4
export const BLANK = '___'

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .trim()
    .replace(/[.,!?;:"“”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()

// Tìm phần cần nhớ như một cụm từ nguyên vẹn trong câu (không khớp "on" bên trong "only").
// → { before, after } hoặc null nếu câu không chứa nó.
export function blankSentence(sentence, answer) {
  if (!sentence || !answer.trim()) return null
  const words = answer.trim().split(/\s+/).map(escapeRegExp).join('\\s+')
  const match = new RegExp(`(^|[^\\p{L}\\p{N}'-])(${words})(?=$|[^\\p{L}\\p{N}'-])`, 'iu').exec(sentence)
  if (!match) return null
  const start = match.index + match[1].length
  return { before: sentence.slice(0, start), after: sentence.slice(start + match[2].length) }
}

// Fisher–Yates với nguồn ngẫu nhiên truyền vào (test cố định được kết quả).
export function shuffleWith(list, rng = Math.random) {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function pickDistractors(item, all, rng = Math.random, count = OPTION_COUNT - 1) {
  const seen = new Set([norm(item.answer)])
  const out = []
  const take = (candidate) => {
    const key = norm(candidate)
    if (!key || seen.has(key) || out.length >= count) return
    seen.add(key)
    out.push(candidate.trim())
  }
  ;(item.mistakes || []).forEach(take)
  const others = all.filter((c) => c.id !== item.id && c.kind === item.kind).map((c) => c.answer)
  shuffleWith(others, rng).forEach(take)
  return out
}

export function buildQuestion(item, all, rng = Math.random) {
  // Ưu tiên đục lỗ trong câu ví dụ (ngữ cảnh thật); không được thì đục lỗ ngay trong dạng đầy đủ
  // ("___ a decision", "put ___ this noise"…); vẫn không được thì hỏi "từ gốc ___".
  const blank = blankSentence(item.example, item.answer) ?? blankSentence(item.pattern, item.answer)
  return {
    id: item.id,
    blank, // null → hỏi theo khuôn "headword ___"
    headword: item.headword,
    answer: item.answer,
    options: shuffleWith([item.answer.trim(), ...pickDistractors(item, all, rng)], rng),
  }
}

// Chế độ gõ: so không phân biệt hoa/thường, bỏ khoảng trắng thừa và dấu câu ở cuối.
export const isCorrectAnswer = (input, answer) => norm(input) !== '' && norm(input) === norm(answer)

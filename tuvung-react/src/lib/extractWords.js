// Tách từ đáng học ra khỏi một đoạn văn dán vào.
//
// Nút thắt thật sự của một cuốn sổ từ vựng cá nhân không phải là ôn, mà là NHẬP: người ta gặp từ
// mới lúc đọc báo, xem phim, đọc email — rồi quên mất, vì phải mở app, gõ lại từ, gõ nghĩa, gõ ví
// dụ. Dán cả đoạn rồi chạm chọn vài từ thì quãng đường đó ngắn hơn hẳn, và câu chứa từ được lấy
// luôn làm ví dụ — đúng ngữ cảnh người học vừa gặp, quý hơn ví dụ lấy từ từ điển.

const MIN_LENGTH = 3

// Từ chức năng tiếng Anh + những từ quá phổ biến: có lọc ra cũng không ai muốn học.
const STOP_WORDS = new Set(
  `a about above after again against all am an and any are as at be because been before being below between both but by
   can cannot could did do does doing down during each few for from further had has have having he her here hers herself
   him himself his how i if in into is it its itself just me more most my myself no nor not now of off on once only or
   other ought our ours ourselves out over own same she should so some such than that the their theirs them themselves
   then there these they this those through to too under until up very was we were what when where which while who whom
   why will with would you your yours yourself yourselves
   also back even get go going got just know like lot make made many much new one say see said take come came want way
   well went think thing things time use used using year years day days people man men woman women`
    .split(/\s+/)
    .filter(Boolean),
)

// Cắt đoạn thành câu. Dấu chấm trong "Mr." hay "U.S." sẽ cắt nhầm, nhưng hậu quả chỉ là câu ví dụ
// hơi cụt — không đáng đổi lấy một bộ luật phức tạp.
function sentencesOf(text) {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * Trả về [{ word, sentence }] theo thứ tự xuất hiện trong đoạn.
 *
 * - `known`: tập từ người học ĐÃ CÓ (chữ thường) — lọc ra luôn, đỡ phải nhìn lại những từ cũ.
 * - Từ được hạ về chữ thường: "Running" và "running" là một từ cần học, không phải hai.
 */
export function extractCandidates(text, { known = new Set(), limit = 60 } = {}) {
  const sentences = sentencesOf(text || '')
  const seen = new Set()
  const out = []
  for (const sentence of sentences) {
    for (const match of sentence.matchAll(/[A-Za-z][A-Za-z'-]*/g)) {
      const word = match[0].toLowerCase().replace(/^[''-]+|[''-]+$/g, '')
      if (word.length < MIN_LENGTH) continue
      if (STOP_WORDS.has(word) || seen.has(word) || known.has(word)) continue
      seen.add(word)
      out.push({ word, sentence })
      if (out.length === limit) return out
    }
  }
  return out
}

import { shuffle } from './srs'
import { TENSES } from './tenses'

// Từ dự phòng dùng khi người dùng CHƯA có từ vựng nào (hoặc đang lọc mà rỗng) — để tab "12 Thì"
// vẫn hiển thị được ví dụ có nghĩa ngay cả trước khi người dùng thêm từ đầu tiên, thay vì phải
// chặn cả tính năng lại chỉ vì thiếu dữ liệu người dùng.
const FALLBACK_WORDS = ['apple', 'book', 'travel', 'music', 'coffee', 'garden', 'friend', 'weather']

// Ưu tiên lấy ngẫu nhiên 1 từ THẬT trong bộ từ vựng người dùng — nhờ cách `tenses.js#example()`
// luôn đặt từ vào vai tân ngữ ("learn the word "X"") nên không cần biết từ đó là từ loại gì vẫn
// ra câu đúng ngữ pháp. Dùng từ dự phòng chỉ khi danh sách rỗng.
export function pickWord(words) {
  const pool = (words || []).map((w) => w.word).filter(Boolean)
  const source = pool.length > 0 ? pool : FALLBACK_WORDS
  return source[Math.floor(Math.random() * source.length)]
}

// Trắc nghiệm "nhận diện thì": hiện 1 câu ví dụ (thể khẳng định), người học chọn đúng thì trong
// 4 lựa chọn. Khác Quiz nghĩa từ (`QuizPanel`) — ở đó số câu bị chặn bởi min(count, pool.length)
// vì hỏi lại đúng 1 từ 2 lần vô nghĩa; ở đây hỏi lại 1 thì lần nữa (với từ ví dụ ngẫu nhiên khác)
// vẫn luyện tập bình thường, nên count luôn được đáp ứng đủ (lặp vòng qua danh sách 12 thì).
export function buildTenseQuestions(count, group, words) {
  let pool = TENSES.slice()
  if (group !== 'all') pool = pool.filter((t) => t.group === group)
  if (pool.length === 0) return []

  const picks = []
  while (picks.length < count) picks.push(...shuffle(pool))
  const chosen = picks.slice(0, count)

  return chosen.map((t) => {
    const word = pickWord(words)
    const sentence = t.example(word).aff
    const distractorSource = TENSES.filter((x) => x.id !== t.id)
    const distractors = shuffle(distractorSource).slice(0, 3)
    // `text` là getter: tên thì tra theo ngôn ngữ giao diện LÚC HIỂN THỊ, nên đổi ngôn ngữ giữa
    // chừng bài luyện tập thì các lựa chọn cũng đổi theo (câu hỏi đang nằm trong state).
    const options = shuffle([t, ...distractors]).map((x) => ({
      optId: x.id,
      get text() {
        return x.name
      },
    }))
    return { tense: t, sentence, options, correctOptId: t.id }
  })
}

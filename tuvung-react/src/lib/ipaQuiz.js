import { shuffle } from './srs'

// Xây danh sách câu hỏi trắc nghiệm IPA từ 1 pool từ vựng (đã lọc theo chủ đề/nhãn ở component
// gọi hàm này). Chỉ nhận từ ĐÃ CÓ `ipa` — từ thiếu IPA bị loại thẳng khỏi pool trước khi hàm
// này chạy (xem `wordsWithIpa()` bên dưới), vì không thể hỏi/kiểm tra IPA của 1 từ chưa có IPA.
//
// direction:
//   'wordToIpa' — hiện từ tiếng Anh, chọn đúng phiên âm IPA trong 4 lựa chọn.
//   'ipaToWord' — hiện phiên âm IPA, chọn đúng từ tiếng Anh trong 4 lựa chọn.
//   'mixed'     — mỗi câu ngẫu nhiên 1 trong 2 chiều trên (mặc định).
export function buildIpaQuestions(pool, count, direction = 'mixed') {
  const n = Math.min(count, pool.length)
  const chosen = shuffle(pool).slice(0, n)
  return chosen.map((w) => {
    const dir = direction === 'mixed' ? (Math.random() < 0.5 ? 'wordToIpa' : 'ipaToWord') : direction
    const keyOf = (x) => (dir === 'wordToIpa' ? x.ipa.trim() : x.word.trim().toLowerCase())

    // Ưu tiên đáp án nhiễu có giá trị khác đáp án đúng và khác nhau giữa các đáp án nhiễu — cùng
    // logic chống trùng đã áp dụng ở QuizPanel (tránh 2 nút hiện y hệt nhau). Việc chấm đúng/sai
    // luôn so bằng id của từ, không bao giờ bị ảnh hưởng dù vẫn còn trùng chữ hiển thị.
    const seen = new Set([keyOf(w)])
    const distractorPool = shuffle(pool.filter((x) => x.id !== w.id))
    const distractors = []
    for (const x of distractorPool) {
      const key = keyOf(x)
      if (!key || seen.has(key)) continue
      seen.add(key)
      distractors.push(x)
      if (distractors.length === 3) break
    }
    if (distractors.length < 3) {
      const usedIds = new Set(distractors.map((d) => d.id))
      for (const x of distractorPool) {
        if (distractors.length === 3) break
        if (!usedIds.has(x.id)) {
          distractors.push(x)
          usedIds.add(x.id)
        }
      }
    }

    const options = shuffle([w, ...distractors]).map((x) => ({
      optId: x.id,
      text: dir === 'wordToIpa' ? x.ipa : x.word,
    }))
    return { word: w, direction: dir, options, correctOptId: w.id }
  })
}

// Từ thiếu `ipa` (chưa tra cứu hoặc tự nhập) bị bỏ qua lặng lẽ ở mọi nơi dùng tính năng IPA
// (trắc nghiệm lẫn màn "Xem từ") — không có màn hình riêng bắt điền IPA trước khi luyện, vì
// phần lớn từ tra cứu tự động lúc "Thêm từ" đã có sẵn IPA; từ nào thiếu thường do tự gõ tay.
export function wordsWithIpa(words) {
  return words.filter((w) => (w.ipa || '').trim())
}

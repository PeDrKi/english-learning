import { HARD_TAG, hasTag, toggleTag } from './tags'

// "Từ mãi không thuộc" (leech).
//
// Một từ bị chấm "Quên" hết lần này tới lần khác sẽ quay vòng mãi trong hàng đợi và ăn hết thời
// gian của phiên học, trong khi vấn đề thường không nằm ở trí nhớ mà ở chính tấm thẻ: nghĩa ghi
// quá dài, quá trừu tượng, hoặc không có câu ví dụ nào để bám vào. Cách xử lý đúng là NÓI CHO
// NGƯỜI HỌC BIẾT và mời họ sửa thẻ, chứ không phải im lặng cho nó quay tiếp.
//
// Ngưỡng 6: ít hơn thì báo quá sớm (quên 2–3 lần là chuyện bình thường của mọi từ mới), nhiều hơn
// thì người học đã mất hàng chục lượt ôn vào một tấm thẻ hỏng.
export const LEECH_THRESHOLD = 6

export const isLeech = (word) => (word?.lapses || 0) >= LEECH_THRESHOLD

// Vừa chạm ngưỡng ở đúng lần quên này (để chỉ gắn nhãn + nhắc một lần, không nhắc lại mỗi lần sau).
export const justBecameLeech = (lapses) => lapses === LEECH_THRESHOLD

// Khi một từ thành leech: tự gắn nhãn "khó nhớ" để nó lọc ra được ở màn Từ vựng. Giữ nguyên nhãn
// nếu người học đã tự gắn trước đó.
export function tagsWithHardFlag(tags) {
  return hasTag(tags, HARD_TAG) ? tags : toggleTag(tags, HARD_TAG)
}

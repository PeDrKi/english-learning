// Chuỗi nhập tay "khó nhớ, thi cử" -> ['khó nhớ', 'thi cử'] (bỏ trống, bỏ trùng, giữ nguyên chữ hoa/thường người dùng gõ)
export function parseTagsInput(input) {
  if (!input) return []
  const seen = new Set()
  const result = []
  for (const raw of input.split(',')) {
    const t = raw.trim()
    if (!t) continue
    const key = t.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(t)
  }
  return result
}

export function formatTagsInput(tags) {
  return (tags || []).join(', ')
}

// Danh sách nhãn khác nhau đang được dùng, sắp xếp theo bảng chữ cái (không phân biệt hoa/thường).
export function getAllTags(words) {
  const set = new Map() // key thường -> dạng hiển thị đầu tiên gặp
  words.forEach((w) => {
    ;(w.tags || []).forEach((t) => {
      const key = t.toLowerCase()
      if (!set.has(key)) set.set(key, t)
    })
  })
  return [...set.values()].sort((a, b) => a.localeCompare(b, 'vi'))
}

// Nhãn có mặt trong danh sách hay không, so khớp không phân biệt hoa/thường (giống mọi nơi
// khác trong app đang lọc/so khớp nhãn).
export function hasTag(tags, tag) {
  return (tags || []).some((t) => t.toLowerCase() === tag.toLowerCase())
}

// Bật/tắt 1 nhãn: nếu đã có (không phân biệt hoa/thường) thì bỏ, chưa có thì thêm vào cuối
// (giữ nguyên dạng chữ hoa/thường được truyền vào cho nhãn mới).
export function toggleTag(tags, tag) {
  const list = tags || []
  return hasTag(list, tag) ? list.filter((t) => t.toLowerCase() !== tag.toLowerCase()) : [...list, tag]
}

// Nhãn có sẵn dùng cho nút đánh dấu nhanh "🚩" ngay trong lúc Học / xem danh sách Từ vựng —
// cùng tên với ví dụ nhãn nêu trong README, để người dùng thấy quen thuộc và có thể lọc lại
// đúng nhãn này ở mọi tab (Học, Quiz, Chính tả, Từ vựng) qua bộ lọc nhãn sẵn có.
export const HARD_TAG = 'khó nhớ'

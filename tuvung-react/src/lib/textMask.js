// Thay từ mục tiêu trong câu ví dụ bằng dấu gạch dưới, để không lộ đáp án chính tả.
// So khớp không phân biệt hoa/thường, theo ranh giới từ (word boundary).
export function blankExample(example, word) {
  if (!example || !word) return example || ''
  try {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`\\b${escaped}\\b`, 'gi')
    return example.replace(re, '_____')
  } catch {
    return example
  }
}

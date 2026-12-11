import { useMemo } from 'react'
import { getAllTags } from '../lib/tags'

// Danh sách nhãn phụ duy nhất đang có trong `words` (đã sắp xếp, xem lib/tags.js) — dùng cho
// dropdown lọc theo nhãn ở nhiều màn hình (Học, Quiz, Chính tả, Từ vựng).
export function useAllTags(words) {
  return useMemo(() => getAllTags(words), [words])
}

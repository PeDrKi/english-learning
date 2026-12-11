import { useMemo } from 'react'

// Map deck.id -> deck — dùng ở các màn hình cần tra cứu nhanh chủ đề của 1 từ theo deck_id
// (VD kiểm tra quyền quản lý qua canManageWord(), xem lib/permissions.js).
export function useDeckById(decks) {
  return useMemo(() => new Map(decks.map((d) => [d.id, d])), [decks])
}

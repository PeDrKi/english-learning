// Hàng đợi ôn câu giao tiếp — tách khỏi component để test riêng và để file component chỉ export
// đúng một component (fast refresh).
export const PHRASE_SESSION_SIZE = 10

// Câu đến hạn, cũ hạn nhất trước. Câu chưa học lần nào có due_at = lúc tạo nên cũng vào đây.
export function duePhraseIds(phrases, now = Date.now(), limit = PHRASE_SESSION_SIZE) {
  return phrases
    .filter((p) => !p.due_at || new Date(p.due_at).getTime() <= now)
    .sort((a, b) => new Date(a.due_at || 0) - new Date(b.due_at || 0))
    .slice(0, limit)
    .map((p) => p.id)
}

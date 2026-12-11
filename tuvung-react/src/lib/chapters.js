// Chương = một cụm chủ đề (VD "Chương 1" gồm "Bài 1" … "Bài 10"). Các hàm thuần ở đây dùng chung
// cho tab Chủ đề và mọi bộ lọc theo chủ đề (Học, Quiz, Chính tả, IPA, Từ vựng).

// So tên theo kiểu người đọc: "Bài 2" đứng trước "Bài 10" (so chuỗi thường thì ngược lại).
const collator = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' })
export const compareNames = (a, b) => collator.compare(a.name, b.name)
export const sortByName = (list) => [...list].sort(compareNames)

// Giá trị của ô lọc khi chọn CẢ CHƯƠNG. Id chủ đề là UUID nên không bao giờ trùng tiền tố này.
export const CHAPTER_FILTER_PREFIX = 'chapter:'
export const chapterFilterValue = (chapterId) => CHAPTER_FILTER_PREFIX + chapterId

// Đổi giá trị ô lọc ('all' | id chủ đề | 'chapter:<id>') thành tập id chủ đề được chọn, hoặc
// null nếu không lọc.
export function deckIdsForFilter(filter, decks) {
  if (!filter || filter === 'all') return null
  if (filter.startsWith(CHAPTER_FILTER_PREFIX)) {
    const chapterId = filter.slice(CHAPTER_FILTER_PREFIX.length)
    return new Set(decks.filter((d) => d.chapter_id === chapterId).map((d) => d.id))
  }
  return new Set([filter])
}

// Lọc danh sách từ theo ô lọc chủ đề/chương.
export function filterWordsByDeck(words, filter, decks) {
  const ids = deckIdsForFilter(filter, decks)
  return ids ? words.filter((w) => ids.has(w.deck_id)) : words
}

// Xếp chủ đề theo chương: [{ chapter, decks }] — các chương theo tên, chủ đề trong chương theo
// tên; cuối cùng là { chapter: null, decks } cho chủ đề chưa xếp chương (giữ thứ tự tạo).
// `includeEmpty`: giữ cả chương chưa có chủ đề nào (tab Chủ đề cần, bộ lọc thì không).
export function groupDecksByChapter(decks, chapters, { includeEmpty = false } = {}) {
  const known = new Set(chapters.map((c) => c.id))
  const sections = sortByName(chapters)
    .map((chapter) => ({ chapter, decks: sortByName(decks.filter((d) => d.chapter_id === chapter.id)) }))
    .filter((s) => includeEmpty || s.decks.length > 0)
  const loose = decks.filter((d) => !d.chapter_id || !known.has(d.chapter_id))
  if (loose.length > 0) sections.push({ chapter: null, decks: loose })
  return sections
}

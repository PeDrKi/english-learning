import { describe, expect, it } from 'vitest'
import { chapterFilterValue, deckIdsForFilter, filterWordsByDeck, groupDecksByChapter, sortByName } from './chapters'

const chapters = [
  { id: 'c2', name: 'Chương 10' },
  { id: 'c1', name: 'Chương 2' },
  { id: 'c3', name: 'Chương trống' },
]
const decks = [
  { id: 'd10', name: 'Bài 10', chapter_id: 'c1' },
  { id: 'd2', name: 'Bài 2', chapter_id: 'c1' },
  { id: 'dx', name: 'Bài lẻ', chapter_id: null },
  { id: 'dy', name: 'Bài A', chapter_id: 'c2' },
  { id: 'dz', name: 'Chương đã xoá', chapter_id: 'gone' },
]

describe('chapters', () => {
  it('xếp tên theo số như người đọc: Bài 2 trước Bài 10', () => {
    expect(sortByName(decks.slice(0, 2)).map((d) => d.name)).toEqual(['Bài 2', 'Bài 10'])
  })

  it('gom chủ đề theo chương, chương theo tên, chủ đề lẻ cuối cùng', () => {
    const sections = groupDecksByChapter(decks, chapters)
    expect(sections.map((s) => s.chapter?.name ?? null)).toEqual(['Chương 2', 'Chương 10', null])
    expect(sections[0].decks.map((d) => d.id)).toEqual(['d2', 'd10'])
    // Chủ đề trỏ tới chương không còn (đã xoá ở máy khác) vẫn hiện ở nhóm lẻ, không biến mất.
    expect(sections[2].decks.map((d) => d.id)).toEqual(['dx', 'dz'])
  })

  it('chương trống chỉ hiện khi includeEmpty', () => {
    expect(groupDecksByChapter(decks, chapters, { includeEmpty: true }).map((s) => s.chapter?.id)).toContain('c3')
    expect(groupDecksByChapter(decks, chapters).map((s) => s.chapter?.id)).not.toContain('c3')
  })

  it('ô lọc: tất cả / một chủ đề / cả chương', () => {
    expect(deckIdsForFilter('all', decks)).toBeNull()
    expect([...deckIdsForFilter('dx', decks)]).toEqual(['dx'])
    expect([...deckIdsForFilter(chapterFilterValue('c1'), decks)].toSorted()).toEqual(['d10', 'd2'])
    const words = [
      { id: 1, deck_id: 'd2' },
      { id: 2, deck_id: 'dx' },
      { id: 3, deck_id: 'd10' },
    ]
    expect(filterWordsByDeck(words, chapterFilterValue('c1'), decks).map((w) => w.id)).toEqual([1, 3])
    expect(filterWordsByDeck(words, 'all', decks)).toBe(words)
  })
})

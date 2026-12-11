import { describe, expect, it } from 'vitest'
import { matchesAdded, matchesMissing, matchesStatus, sortWords, usedPos } from './wordFilters'

const NOW = new Date(2026, 5, 15, 9, 0).getTime() // 9 giờ sáng giờ máy

describe('wordFilters', () => {
  it('"Hôm nay" tính từ 0 giờ theo giờ máy; từ chưa có created_at (thêm lúc mất mạng) coi như vừa thêm', () => {
    const lastNight = new Date(2026, 5, 14, 23, 59).toISOString()
    const thisMorning = new Date(2026, 5, 15, 0, 1).toISOString()
    expect(matchesAdded({ created_at: lastNight }, 'today', NOW)).toBe(false)
    expect(matchesAdded({ created_at: thisMorning }, 'today', NOW)).toBe(true)
    expect(matchesAdded({ created_at: lastNight }, '7d', NOW)).toBe(true)
    expect(matchesAdded({}, 'today', NOW)).toBe(true)
  })

  it('từ chưa học không bao giờ tính là "đến hạn ôn"; chiều Việt→Anh tới hạn cũng tính', () => {
    const past = new Date(NOW - 1000).toISOString()
    const future = new Date(NOW + 86_400_000).toISOString()
    expect(matchesStatus({ repetitions: 0, due_at: past, due_at_rev: past }, 'due', NOW)).toBe(false)
    expect(matchesStatus({ repetitions: 1, due_at: future, due_at_rev: past }, 'due', NOW)).toBe(true)
    expect(matchesStatus({ repetitions: 1, due_at: future, due_at_rev: future }, 'due', NOW)).toBe(false)
  })

  it('thiếu thông tin: chỉ khoảng trắng cũng là thiếu', () => {
    expect(matchesMissing({ ipa: '  ' }, 'ipa')).toBe(true)
    expect(matchesMissing({ example: 'Hi.' }, 'example')).toBe(false)
    expect(matchesMissing({ pos: [] }, 'pos')).toBe(true)
  })

  it('từ loại theo thứ tự chuẩn; A→Z không phân biệt hoa/thường; "mới thêm trước" giữ nguyên mảng', () => {
    expect(usedPos([{ pos: ['verb'] }, { pos: ['idiom', 'noun'] }, {}])).toEqual(['noun', 'verb', 'idiom'])
    const list = [{ word: 'banana' }, { word: 'Apple' }, { word: 'cherry' }]
    expect(sortWords(list, 'az').map((w) => w.word)).toEqual(['Apple', 'banana', 'cherry'])
    expect(sortWords(list, 'newest')).toBe(list)
  })
})

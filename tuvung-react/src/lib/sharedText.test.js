import { describe, expect, it } from 'vitest'
import { consumeSharedText, isSingleWord } from './sharedText'

const loc = (search) => ({ search, pathname: '/add' })

describe('consumeSharedText', () => {
  it('lấy nội dung từ tham số text', () => {
    expect(consumeSharedText(loc('?text=resilient'))).toBe('resilient')
  })

  it('ghép cả tiêu đề khi app chia sẻ gửi cả hai', () => {
    expect(consumeSharedText(loc('?text=hello%20there&title=BBC'))).toBe('hello there BBC')
  })

  it('không có gì được chia sẻ → chuỗi rỗng', () => {
    expect(consumeSharedText(loc(''))).toBe('')
    expect(consumeSharedText(loc('?other=1'))).toBe('')
    expect(consumeSharedText(null)).toBe('')
  })

  it('dọn tham số khỏi URL sau khi đọc', () => {
    window.history.replaceState(null, '', '/add?text=resilient')
    expect(consumeSharedText()).toBe('resilient')
    expect(window.location.pathname + window.location.search).toBe('/add')
  })
})

describe('isSingleWord', () => {
  it('phân biệt một từ với cả đoạn', () => {
    expect(isSingleWord('resilient')).toBe(true)
    expect(isSingleWord('  well-being ')).toBe(true)
    expect(isSingleWord('a whole sentence here')).toBe(false)
    expect(isSingleWord('')).toBe(false)
  })
})

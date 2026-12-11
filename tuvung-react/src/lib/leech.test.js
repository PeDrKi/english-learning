import { describe, expect, it } from 'vitest'
import { LEECH_THRESHOLD, isLeech, justBecameLeech, tagsWithHardFlag } from './leech'
import { HARD_TAG } from './tags'

describe('leech', () => {
  it('chưa đủ ngưỡng thì chưa phải từ "mãi không thuộc"', () => {
    expect(isLeech({ lapses: LEECH_THRESHOLD - 1 })).toBe(false)
    expect(isLeech({ lapses: LEECH_THRESHOLD })).toBe(true)
    expect(isLeech({})).toBe(false)
    expect(isLeech(null)).toBe(false)
  })

  it('chỉ báo đúng 1 lần, ở lần quên chạm ngưỡng', () => {
    expect(justBecameLeech(LEECH_THRESHOLD)).toBe(true)
    expect(justBecameLeech(LEECH_THRESHOLD + 1)).toBe(false)
    expect(justBecameLeech(LEECH_THRESHOLD - 1)).toBe(false)
  })

  it('gắn nhãn "khó nhớ" mà không đụng tới nhãn sẵn có, và không gắn trùng', () => {
    expect(tagsWithHardFlag(['ielts'])).toEqual(['ielts', HARD_TAG])
    expect(tagsWithHardFlag([HARD_TAG])).toEqual([HARD_TAG])
    expect(tagsWithHardFlag(undefined)).toEqual([HARD_TAG])
  })
})

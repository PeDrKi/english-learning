import { describe, expect, it } from 'vitest'
import { extractCandidates } from './extractWords'

const TEXT = `The company decided to mitigate the risk. Mitigate was a deliberate choice.
Our resilient team met the deadline despite heavy rain.`

describe('extractCandidates', () => {
  it('bỏ từ chức năng, bỏ từ quá ngắn, giữ thứ tự xuất hiện', () => {
    const words = extractCandidates(TEXT).map((c) => c.word)
    expect(words).toContain('company')
    expect(words).toContain('mitigate')
    expect(words).toContain('resilient')
    expect(words).not.toContain('the')
    expect(words).not.toContain('to')
    expect(words.indexOf('company')).toBeLessThan(words.indexOf('resilient'))
  })

  it('mỗi từ chỉ hiện 1 lần, không phân biệt hoa thường', () => {
    const words = extractCandidates(TEXT).map((c) => c.word)
    expect(words.filter((w) => w === 'mitigate')).toHaveLength(1)
  })

  it('kèm đúng CÂU chứa từ, để dùng làm ví dụ', () => {
    const got = extractCandidates(TEXT).find((c) => c.word === 'deadline')
    expect(got.sentence).toBe('Our resilient team met the deadline despite heavy rain.')
  })

  it('bỏ những từ người học đã có', () => {
    const words = extractCandidates(TEXT, { known: new Set(['mitigate', 'company']) }).map((c) => c.word)
    expect(words).not.toContain('mitigate')
    expect(words).not.toContain('company')
    expect(words).toContain('resilient')
  })

  it('cắt bớt theo limit và chịu được đầu vào rỗng', () => {
    expect(extractCandidates(TEXT, { limit: 2 })).toHaveLength(2)
    expect(extractCandidates('')).toEqual([])
    expect(extractCandidates(null)).toEqual([])
    expect(extractCandidates('123 !!! ???')).toEqual([])
  })

  it('giữ nguyên dấu nháy trong từ (don\'t → dont? không: "don" bị bỏ vì là từ chức năng)', () => {
    const words = extractCandidates("She can't overstate the well-being of her colleagues.").map((c) => c.word)
    expect(words).toContain('well-being')
    expect(words).toContain('overstate')
    expect(words).toContain('colleagues')
  })
})

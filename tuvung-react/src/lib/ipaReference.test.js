import { describe, expect, it } from 'vitest'
import { IPA_CONSONANTS, IPA_VOWELS } from './ipaReference'

describe('ipaReference', () => {
  it('mọi ký hiệu (nguyên âm + phụ âm) đều duy nhất, không lặp', () => {
    const all = [...IPA_VOWELS, ...IPA_CONSONANTS].map((x) => x.symbol)
    expect(new Set(all).size).toBe(all.length)
  })

  it('mọi mục đều có symbol và example khác rỗng', () => {
    for (const x of [...IPA_VOWELS, ...IPA_CONSONANTS]) {
      expect(x.symbol.trim()).not.toBe('')
      expect(x.example.trim()).not.toBe('')
    }
  })

  it('nguyên âm có phân loại đơn/đôi (note), phụ âm không cần', () => {
    expect(IPA_VOWELS.every((v) => v.note === 'Nguyên âm đơn' || v.note === 'Nguyên âm đôi')).toBe(true)
  })
})

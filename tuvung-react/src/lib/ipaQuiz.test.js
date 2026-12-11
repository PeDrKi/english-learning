import { describe, expect, it } from 'vitest'
import { buildIpaQuestions, wordsWithIpa } from './ipaQuiz'

const words = [
  { id: 'w1', word: 'apple', ipa: '/ˈæpəl/' },
  { id: 'w2', word: 'banana', ipa: '/bəˈnɑːnə/' },
  { id: 'w3', word: 'cat', ipa: '/kæt/' },
  { id: 'w4', word: 'dog', ipa: '/dɒɡ/' },
  { id: 'w5', word: 'run', ipa: '' }, // thiếu IPA — phải bị loại ở wordsWithIpa()
]

describe('wordsWithIpa', () => {
  it('chỉ giữ lại từ có ipa khác rỗng (bỏ qua lặng lẽ từ thiếu ipa)', () => {
    expect(wordsWithIpa(words).map((w) => w.id)).toEqual(['w1', 'w2', 'w3', 'w4'])
  })

  it('coi chuỗi chỉ toàn khoảng trắng cũng là thiếu ipa', () => {
    expect(wordsWithIpa([{ id: 'x', word: 'a', ipa: '   ' }])).toEqual([])
  })
})

describe('buildIpaQuestions', () => {
  const pool = words.filter((w) => w.ipa)

  it('lấy đúng min(count, pool.length) câu hỏi', () => {
    expect(buildIpaQuestions(pool, 2, 'wordToIpa')).toHaveLength(2)
    expect(buildIpaQuestions(pool, 100, 'wordToIpa')).toHaveLength(pool.length)
  })

  it('chiều wordToIpa: mỗi câu có đúng 4 lựa chọn IPA, không lựa chọn nào trùng nhau', () => {
    const qs = buildIpaQuestions(pool, 4, 'wordToIpa')
    for (const q of qs) {
      expect(q.direction).toBe('wordToIpa')
      expect(q.options).toHaveLength(4)
      const texts = q.options.map((o) => o.text)
      expect(new Set(texts).size).toBe(4)
      // Đáp án đúng phải là IPA của chính từ đang hỏi.
      const correct = q.options.find((o) => o.optId === q.correctOptId)
      expect(correct.text).toBe(q.word.ipa)
    }
  })

  it('chiều ipaToWord: mỗi câu có đúng 4 lựa chọn TỪ, không lựa chọn nào trùng nhau', () => {
    const qs = buildIpaQuestions(pool, 4, 'ipaToWord')
    for (const q of qs) {
      expect(q.direction).toBe('ipaToWord')
      expect(q.options).toHaveLength(4)
      const texts = q.options.map((o) => o.text)
      expect(new Set(texts).size).toBe(4)
      const correct = q.options.find((o) => o.optId === q.correctOptId)
      expect(correct.text).toBe(q.word.word)
    }
  })

  it('chiều mixed: mỗi câu là 1 trong 2 chiều hợp lệ, đáp án đúng luôn khớp với chiều của câu đó', () => {
    const qs = buildIpaQuestions(pool, 4, 'mixed')
    for (const q of qs) {
      expect(['wordToIpa', 'ipaToWord']).toContain(q.direction)
      const correct = q.options.find((o) => o.optId === q.correctOptId)
      expect(correct.text).toBe(q.direction === 'wordToIpa' ? q.word.ipa : q.word.word)
    }
  })

  it('pool chỉ có đúng 4 từ vẫn đủ 4 lựa chọn không trùng (không panic khi ít lựa chọn nhiễu)', () => {
    const qs = buildIpaQuestions(pool, 4, 'wordToIpa')
    expect(qs).toHaveLength(4)
    expect(qs.every((q) => q.options.length === 4)).toBe(true)
  })
})

import { describe, expect, it } from 'vitest'
import { buildTenseQuestions, pickWord } from './tenseQuiz'
import { TENSES } from './tenses'

describe('pickWord', () => {
  it('có từ vựng: luôn trả về 1 trong các từ đó', () => {
    const words = [{ word: 'apple' }, { word: 'banana' }]
    for (let i = 0; i < 20; i++) {
      expect(['apple', 'banana']).toContain(pickWord(words))
    }
  })

  it('không có từ vựng (rỗng hoặc undefined): vẫn trả về 1 từ dự phòng khác rỗng', () => {
    expect(pickWord([]).length).toBeGreaterThan(0)
    expect(pickWord(undefined).length).toBeGreaterThan(0)
  })
})

describe('buildTenseQuestions', () => {
  const words = [{ word: 'apple' }, { word: 'banana' }, { word: 'cat' }]

  it('luôn tạo đủ đúng số câu hỏi yêu cầu, kể cả khi count > số thì trong nhóm (lặp vòng)', () => {
    expect(buildTenseQuestions(5, 'all', words)).toHaveLength(5)
    expect(buildTenseQuestions(20, 'all', words)).toHaveLength(20)
    expect(buildTenseQuestions(8, 'present', words)).toHaveLength(8) // nhóm "present" chỉ có 4 thì
  })

  it('mỗi câu hỏi chỉ chứa thì thuộc đúng nhóm đã lọc', () => {
    const qs = buildTenseQuestions(12, 'past', words)
    expect(qs.every((q) => q.tense.group === 'past')).toBe(true)
  })

  it('mỗi câu có đúng 4 lựa chọn, không lựa chọn nào trùng nhau, đáp án đúng khớp q.tense', () => {
    const qs = buildTenseQuestions(6, 'all', words)
    for (const q of qs) {
      expect(q.options).toHaveLength(4)
      expect(new Set(q.options.map((o) => o.text)).size).toBe(4)
      const correct = q.options.find((o) => o.optId === q.correctOptId)
      expect(correct.text).toBe(q.tense.name)
      expect(q.correctOptId).toBe(q.tense.id)
    }
  })

  it('câu ví dụ sinh ra khớp đúng với example(word).aff của thì đó', () => {
    const qs = buildTenseQuestions(TENSES.length, 'all', words)
    for (const q of qs) {
      // Không biết trước từ nào được chọn ngẫu nhiên, nhưng câu phải khớp với 1 trong các từ có sẵn.
      const possible = words.map((w) => q.tense.example(w.word).aff)
      expect(possible).toContain(q.sentence)
    }
  })
})

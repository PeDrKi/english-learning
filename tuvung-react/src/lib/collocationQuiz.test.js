import { describe, expect, it } from 'vitest'
import { blankSentence, buildQuestion, isCorrectAnswer, pickDistractors, shuffleWith } from './collocationQuiz'

// Nguồn "ngẫu nhiên" cố định để kết quả test không đổi giữa các lần chạy.
const fixedRng = () => 0

const rely = {
  id: 'a',
  kind: 'prepositional_verb',
  headword: 'rely',
  answer: 'on',
  mistakes: ['in', 'at'],
  example: 'You can only rely on me.',
}
const suffer = { id: 'b', kind: 'prepositional_verb', headword: 'suffer', answer: 'from', mistakes: [], example: '' }
const interested = {
  id: 'c',
  kind: 'prepositional_verb',
  headword: 'interested',
  answer: 'in',
  mistakes: [],
  example: '',
}
const prevent = {
  id: 'd',
  kind: 'verb_noun',
  headword: 'prevent',
  answer: 'sb from V-ing',
  mistakes: ['sb to V'],
  example: 'Rain prevented us from going out.',
}

describe('blankSentence', () => {
  it('đục lỗ đúng cụm nguyên vẹn, không khớp bên trong từ khác ("on" trong "only")', () => {
    expect(blankSentence(rely.example, 'on')).toEqual({ before: 'You can only rely ', after: ' me.' })
    expect(blankSentence('Depend ON it!', 'on')).toEqual({ before: 'Depend ', after: ' it!' })
  })

  it('cụm nhiều từ; câu không chứa đáp án → null', () => {
    expect(blankSentence('I look forward to seeing you.', 'forward to')).toEqual({
      before: 'I look ',
      after: ' seeing you.',
    })
    expect(blankSentence(prevent.example, prevent.answer)).toBeNull()
    expect(blankSentence('', 'on')).toBeNull()
  })
})

describe('đáp án nhiễu', () => {
  it('ưu tiên lỗi hay gặp của chính mục, bù bằng đáp án của mục khác CÙNG loại, không trùng đáp án đúng', () => {
    const d = pickDistractors(rely, [rely, suffer, interested, prevent], fixedRng)
    expect(d.slice(0, 2)).toEqual(['in', 'at'])
    expect(d).toHaveLength(3)
    expect(d[2]).toBe('from') // "in" của interested đã có → không lặp; không lấy "sb from V-ing" khác loại
  })

  it('ít dữ liệu thì ít đáp án hơn, không bao giờ chứa đáp án đúng', () => {
    expect(pickDistractors(suffer, [suffer], fixedRng)).toEqual([])
    expect(pickDistractors({ ...suffer, mistakes: ['FROM', 'of'] }, [suffer], fixedRng)).toEqual(['of'])
  })
})

describe('buildQuestion', () => {
  it('có câu ví dụ chứa đáp án → hỏi trong câu; các lựa chọn gồm đáp án đúng', () => {
    const q = buildQuestion(rely, [rely, suffer], fixedRng)
    expect(q.blank).toEqual({ before: 'You can only rely ', after: ' me.' })
    expect(q.options).toHaveLength(4)
    expect(q.options).toContain('on')
  })

  it('không có câu chứa đáp án → hỏi theo khuôn từ gốc', () => {
    const q = buildQuestion(prevent, [prevent], fixedRng)
    expect(q.blank).toBeNull()
    expect(q.headword).toBe('prevent')
    expect(q.options.toSorted()).toEqual(['sb from V-ing', 'sb to V'])
  })
})

it('shuffleWith không sửa mảng gốc và giữ đủ phần tử', () => {
  const list = [1, 2, 3, 4]
  const out = shuffleWith(list, () => 0.5)
  expect(list).toEqual([1, 2, 3, 4])
  expect(out.toSorted()).toEqual([1, 2, 3, 4])
})

it('isCorrectAnswer bỏ qua hoa/thường, khoảng trắng thừa, dấu câu cuối; chuỗi rỗng là sai', () => {
  expect(isCorrectAnswer('  ON. ', 'on')).toBe(true)
  expect(isCorrectAnswer('sb  from v-ing', 'sb from V-ing')).toBe(true)
  expect(isCorrectAnswer('in', 'on')).toBe(false)
  expect(isCorrectAnswer('', '')).toBe(false)
})

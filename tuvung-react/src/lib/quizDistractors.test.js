import { describe, expect, it } from 'vitest'
import { isWeakWord, pickDistractors, pickQuizTargets } from './quizDistractors'

const w = (id, meaning, extra = {}) => ({ id, word: id, meaning, deck_id: null, tags: [], ...extra })

describe('pickDistractors', () => {
  it('không bao giờ lấy chính nó, và không lấy từ trùng nghĩa với đáp án đúng', () => {
    const target = w('a', 'giảm nhẹ')
    const pool = [target, w('b', 'giảm nhẹ'), w('c', 'hạn chót'), w('d', 'hàng xóm'), w('e', 'thời tiết')]
    const got = pickDistractors(target, pool)
    expect(got.map((x) => x.id)).not.toContain('a')
    expect(got.map((x) => x.id)).not.toContain('b')
    expect(got).toHaveLength(3)
  })

  it('ưu tiên từ có nghĩa dùng chung từ với đáp án đúng (nhiễu "suýt đúng")', () => {
    const target = w('mitigate', 'giảm nhẹ tác động')
    const pool = [
      target,
      ...Array.from({ length: 12 }, (_, i) => w(`xa${i}`, `nghĩa không liên quan số ${i}`)),
      w('reduce', 'giảm bớt số lượng'),
      w('soften', 'làm nhẹ đi'),
    ]
    const ids = pickDistractors(target, pool).map((x) => x.id)
    expect(ids).toContain('reduce')
    expect(ids).toContain('soften')
  })

  it('ưu tiên cùng chủ đề rồi mới tới chung nhãn', () => {
    const target = w('a', 'aaa', { deck_id: 'd1', tags: ['ielts'] })
    const pool = [
      target,
      w('cungchude', 'bbb', { deck_id: 'd1' }),
      w('chungnhan', 'ccc', { tags: ['ielts'] }),
      ...Array.from({ length: 8 }, (_, i) => w(`khac${i}`, `ddd ${i}`)),
    ]
    const ids = pickDistractors(target, pool, 2).map((x) => x.id)
    expect(ids).toEqual(['cungchude', 'chungnhan'])
  })

  it('từ quá phổ biến trong nghĩa ("của", "người"…) không được tính là gần nghĩa', () => {
    const target = w('a', 'người hàng xóm')
    const pool = [target, w('chungtuphobien', 'người lạ mặt'), w('gannghia', 'hàng xóm láng giềng')]
    expect(pickDistractors(target, pool, 1)[0].id).toBe('gannghia')
  })

  it('bộ từ ít quá thì vẫn trả đủ số lượng, kể cả phải lấy từ trùng nghĩa', () => {
    const target = w('a', 'giống nhau')
    const pool = [target, w('b', 'giống nhau'), w('c', 'giống nhau'), w('d', 'giống nhau')]
    expect(pickDistractors(target, pool)).toHaveLength(3)
  })

  it('xáo trộn giữa những từ cùng điểm — không phải lần nào cũng ra đúng một bộ', () => {
    const target = w('a', 'aaa')
    const pool = [target, ...Array.from({ length: 20 }, (_, i) => w(`x${i}`, `nghia ${i}`))]
    const runs = new Set(
      Array.from({ length: 12 }, () =>
        pickDistractors(target, pool)
          .map((x) => x.id)
          .join(','),
      ),
    )
    expect(runs.size).toBeGreaterThan(1)
  })
})

describe('pickQuizTargets — một nửa số câu cho từ yếu', () => {
  const NOW = new Date('2026-06-15T12:00:00Z').getTime()
  const future = new Date(NOW + 86_400_000).toISOString()
  const ok = (id) => ({ id, repetitions: 3, due_at: future, quiz_correct: 5, quiz_wrong: 0 })
  const weak = (id) => ({ ...ok(id), quiz_correct: 0, quiz_wrong: 3 })

  it('nhận ra từ yếu: hay sai quiz, quên nhiều lần, hoặc đang đến hạn', () => {
    expect(isWeakWord(ok('a'), NOW)).toBe(false)
    expect(isWeakWord(weak('a'), NOW)).toBe(true)
    expect(isWeakWord({ ...ok('a'), lapses: 2 }, NOW)).toBe(true)
    expect(isWeakWord({ ...ok('a'), due_at: new Date(NOW - 1000).toISOString() }, NOW)).toBe(true)
  })

  it('10 câu từ 100 từ (5 yếu) → đủ cả 5 từ yếu, không trùng, đúng 10 câu', () => {
    const pool = [
      ...Array.from({ length: 95 }, (_, i) => ok(`o${i}`)),
      ...Array.from({ length: 5 }, (_, i) => weak(`w${i}`)),
    ]
    for (let round = 0; round < 20; round++) {
      const picked = pickQuizTargets(pool, 10, NOW)
      expect(picked).toHaveLength(10)
      expect(new Set(picked.map((w) => w.id)).size).toBe(10)
      expect(picked.filter((w) => w.id.startsWith('w'))).toHaveLength(5)
    }
  })

  it('toàn từ yếu thì vẫn chỉ một nửa là chắc chắn từ yếu, phần còn lại lấp đủ số câu', () => {
    const pool = Array.from({ length: 30 }, (_, i) => weak(`w${i}`))
    expect(pickQuizTargets(pool, 10, NOW)).toHaveLength(10)
  })
})

import { describe, expect, it } from 'vitest'
import {
  applyPendingCollocationProgress,
  applyPendingPhraseProgress,
  applyPendingProgress,
  classifyResult,
  enqueueCollocationProgress,
  enqueuePhraseProgress,
  enqueueProgress,
  enqueueReview,
  reviveQueue,
  countPendingResults,
} from './outbox'

describe('outbox — hàng đợi kết quả học khi mất mạng', () => {
  it('tiến trình của cùng 1 từ được gộp vào 1 mục, field mới đè field cũ', () => {
    let q = enqueueProgress([], 'w1', { repetitions: 1, due_at: 'a' })
    q = enqueueProgress(q, 'w2', { quiz_correct: 1 })
    q = enqueueProgress(q, 'w1', { repetitions: 2, ease_factor: 2.6 })
    expect(q).toEqual([
      { type: 'progress', wordId: 'w1', fields: { repetitions: 2, due_at: 'a', ease_factor: 2.6 } },
      { type: 'progress', wordId: 'w2', fields: { quiz_correct: 1 } },
    ])
  })

  it('không gộp vào mục đang gửi dở — tạo mục mới để thay đổi sau không bị mất', () => {
    const sending = { type: 'progress', wordId: 'w1', fields: { repetitions: 1 }, sending: true }
    const q = enqueueProgress([sending], 'w1', { repetitions: 2 })
    expect(q).toHaveLength(2)
    expect(q[0]).toBe(sending)
    expect(q[1]).toEqual({ type: 'progress', wordId: 'w1', fields: { repetitions: 2 } })
  })

  it('không sửa mảng/đối tượng cũ (state React)', () => {
    const original = [{ type: 'progress', wordId: 'w1', fields: { repetitions: 1 } }]
    const next = enqueueProgress(original, 'w1', { repetitions: 2 })
    expect(original[0].fields.repetitions).toBe(1)
    expect(next).not.toBe(original)
  })

  it('nhật ký ôn giữ đủ từng dòng, đúng thứ tự', () => {
    let q = enqueueReview([], { word_id: 'w1', quality: 2, direction: 'recognition', reviewed_at: 't1' })
    q = enqueueReview(q, { word_id: 'w1', quality: 3, direction: 'recognition', reviewed_at: 't2' })
    expect(q.map((i) => i.entry.reviewed_at)).toEqual(['t1', 't2'])
  })

  it('applyPendingProgress đè thay đổi còn chờ gửi lên dữ liệu máy chủ, từ khác giữ nguyên', () => {
    const words = [
      { id: 'w1', word: 'apple', repetitions: 0 },
      { id: 'w2', word: 'pear', repetitions: 5 },
    ]
    let q = enqueueProgress([], 'w1', { repetitions: 1 })
    q = enqueueReview(q, { word_id: 'w1', quality: 2 })
    const out = applyPendingProgress(words, q)
    expect(out[0]).toEqual({ id: 'w1', word: 'apple', repetitions: 1 })
    expect(out[1]).toBe(words[1])
    expect(applyPendingProgress(words, [])).toBe(words)
  })

  it.each([
    [null, 'sent'],
    [{ code: 'network_error', status: 0 }, 'retry'],
    [{ code: 'internal_error', status: 500 }, 'retry'],
    [{ code: 'rate_limited', status: 429 }, 'retry'],
    [{ code: 'token_expired', status: 401 }, 'retry'],
    [{ code: 'not_found', status: 404 }, 'drop'],
    [{ code: 'validation_error', status: 400 }, 'drop'],
  ])('classifyResult(%o) → %s', (error, expected) => {
    expect(classifyResult(error)).toBe(expected)
  })

  it('reviveQueue bỏ cờ sending còn sót và mục hỏng', () => {
    const stored = [{ type: 'progress', wordId: 'w1', fields: {}, sending: true }, null, { type: 'la' }]
    expect(reviveQueue(stored)).toEqual([{ type: 'progress', wordId: 'w1', fields: {} }])
    expect(reviveQueue(undefined)).toEqual([])
  })
})

describe('countPendingResults — số kết quả học hiển thị cho người dùng', () => {
  const progress = (wordId) => ({ type: 'progress', wordId, fields: {} })
  const review = (wordId) => ({ type: 'review', entry: { wordId } })

  it('mỗi lượt ôn (1 mục tiến trình + 1 dòng nhật ký) chỉ tính là 1 kết quả', () => {
    expect(countPendingResults([progress('a'), review('a'), progress('b'), review('b')])).toBe(2)
  })

  it('ôn cùng 1 từ 2 lần: tiến trình gộp làm 1 nhưng vẫn là 2 lượt ôn', () => {
    expect(countPendingResults([progress('a'), review('a'), review('a')])).toBe(2)
  })

  it('chỉ còn 1 loại chưa gửi xong thì vẫn lớn hơn 0; hàng đợi rỗng là 0', () => {
    expect(countPendingResults([progress('a')])).toBe(1)
    expect(countPendingResults([review('a')])).toBe(1)
    expect(countPendingResults([])).toBe(0)
  })

  describe('câu giao tiếp dùng chung hàng đợi', () => {
    it('tiến trình của cùng 1 câu được gộp, KHÔNG gộp lẫn với từ vựng trùng id', () => {
      let q = enqueuePhraseProgress([], 'x1', { repetitions: 1, due_at: 'a' })
      q = enqueueProgress(q, 'x1', { repetitions: 9 })
      q = enqueuePhraseProgress(q, 'x1', { repetitions: 2 })
      expect(q).toEqual([
        { type: 'phraseProgress', phraseId: 'x1', fields: { repetitions: 2, due_at: 'a' } },
        { type: 'progress', wordId: 'x1', fields: { repetitions: 9 } },
      ])
    })

    it('applyPendingPhraseProgress chỉ đè tiến trình của câu, không lấy tiến trình của từ', () => {
      const phrases = [
        { id: 'p1', repetitions: 0 },
        { id: 'p2', repetitions: 3 },
      ]
      let q = enqueueProgress([], 'p2', { repetitions: 99 })
      q = enqueuePhraseProgress(q, 'p1', { repetitions: 1 })
      const out = applyPendingPhraseProgress(phrases, q)
      expect(out[0]).toEqual({ id: 'p1', repetitions: 1 })
      expect(out[1]).toBe(phrases[1])
      expect(applyPendingProgress([{ id: 'p1', repetitions: 0 }], q)[0].repetitions).toBe(0)
    })

    it('reviveQueue giữ mục của câu khi nạp lại từ kho; đếm 1 lượt ôn câu = 1', () => {
      const stored = [
        { type: 'phraseProgress', phraseId: 'p1', fields: { repetitions: 1 }, sending: true },
        { type: 'review', entry: { phrase_id: 'p1', quality: 3 } },
      ]
      const q = reviveQueue(stored)
      expect(q).toEqual([
        { type: 'phraseProgress', phraseId: 'p1', fields: { repetitions: 1 } },
        { type: 'review', entry: { phrase_id: 'p1', quality: 3 } },
      ])
      expect(countPendingResults(q)).toBe(1)
    })
  })
})

describe('outbox — collocation', () => {
  it('gộp theo collocation, đè lên danh sách vừa tải, giữ lại khi nạp từ kho, tính vào số chờ đồng bộ', () => {
    let q = enqueueCollocationProgress([], 'c1', { repetitions: 1 })
    q = enqueueCollocationProgress(q, 'c1', { repetitions: 2, due_at: 'x' })
    q = enqueuePhraseProgress(q, 'c1', { repetitions: 9 }) // cùng id nhưng khác loại → không gộp
    expect(q).toEqual([
      { type: 'collocationProgress', collocationId: 'c1', fields: { repetitions: 2, due_at: 'x' } },
      { type: 'phraseProgress', phraseId: 'c1', fields: { repetitions: 9 } },
    ])
    expect(applyPendingCollocationProgress([{ id: 'c1', repetitions: 0 }, { id: 'c2' }], q)).toEqual([
      { id: 'c1', repetitions: 2, due_at: 'x' },
      { id: 'c2' },
    ])
    expect(reviveQueue([{ ...q[0], sending: true }])).toEqual([q[0]])
    expect(countPendingResults([q[0], enqueueReview([], { phrase_id: 'c1' })[0]])).toBe(1)
  })
})

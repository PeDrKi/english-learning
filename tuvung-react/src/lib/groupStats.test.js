import { describe, expect, it } from 'vitest'
import { toMemberStats } from './groupStats'

describe('toMemberStats — đổi dòng thống kê của BE sang hình dạng giao diện dùng', () => {
  const row = {
    user_id: 'u1',
    total_words: 10,
    started: 4,
    due: 7,
    quiz_correct: 3,
    quiz_wrong: 1,
    last_reviewed_at: '2026-06-15T12:00:00.000Z',
  }

  it('đổi tên field, tính % quiz, đổi thời gian sang ms', () => {
    expect(toMemberStats(row)).toEqual({
      userId: 'u1',
      totalWords: 10,
      started: 4,
      due: 7,
      quizCorrect: 3,
      quizWrong: 1,
      quizPct: 75,
      lastReviewedAt: new Date('2026-06-15T12:00:00.000Z').getTime(),
    })
  })

  it('chưa làm quiz → quizPct null (không chia cho 0); chưa ôn lần nào → lastReviewedAt null', () => {
    const fresh = toMemberStats({ ...row, quiz_correct: 0, quiz_wrong: 0, last_reviewed_at: null })
    expect(fresh.quizPct).toBeNull()
    expect(fresh.lastReviewedAt).toBeNull()
  })

  it('làm tròn % quiz', () => {
    expect(toMemberStats({ ...row, quiz_correct: 2, quiz_wrong: 1 }).quizPct).toBe(67)
  })
})

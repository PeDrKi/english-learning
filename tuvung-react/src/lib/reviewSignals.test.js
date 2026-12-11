import { describe, expect, it } from 'vitest'
import { enqueueReview } from './outbox'
import { SESSION_ID, personalProgress, reviewSignals, reviewsToCsv } from './reviewSignals'

describe('reviewSignals', () => {
  it('kèm mã buổi học (uuid), thời gian trả lời làm tròn, đáp án sai đã gọn', () => {
    expect(SESSION_ID).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(reviewSignals({ answerMs: 1234.6, wrongAnswer: '  quả táo ' })).toEqual({
      session_id: SESSION_ID,
      answer_ms: 1235,
      wrong_answer: 'quả táo',
    })
  })

  it('bỏ giá trị vô nghĩa: thời gian âm / quá 1 giờ / không phải số, đáp án sai rỗng; cắt còn 200 ký tự', () => {
    expect(reviewSignals({ answerMs: -5, wrongAnswer: '   ' })).toEqual({ session_id: SESSION_ID })
    expect(reviewSignals({ answerMs: 3_600_001 })).toEqual({ session_id: SESSION_ID })
    expect(reviewSignals({ answerMs: undefined })).toEqual({ session_id: SESSION_ID })
    expect(reviewSignals({ wrongAnswer: 'x'.repeat(300) }).wrong_answer).toHaveLength(200)
  })

  it('người học TẮT lịch ôn thông minh → không gửi gì', () => {
    expect(reviewSignals({ answerMs: 900, wrongAnswer: 'sai' }, false)).toEqual({})
  })

  it('hàng đợi offline giữ nguyên các field này để gửi sau', () => {
    const entry = { word_id: 'w1', quality: 2, ...reviewSignals({ answerMs: 800 }) }
    expect(enqueueReview([], entry)[0].entry).toEqual(entry)
  })
})

describe('personalProgress', () => {
  it('phần trăm tới ngưỡng, không vượt 100; đủ ngưỡng thì reached', () => {
    expect(personalProgress(250)).toEqual({ count: 250, threshold: 1000, percent: 25, reached: false })
    expect(personalProgress(1500)).toMatchObject({ percent: 100, reached: true })
    expect(personalProgress(undefined)).toMatchObject({ count: 0, percent: 0 })
  })
})

describe('reviewsToCsv', () => {
  it('dòng tiêu đề, bọc nháy ô có dấu phẩy, chặn ô bị Excel hiểu là công thức', () => {
    const csv = reviewsToCsv([
      { reviewed_at: '2026-11-01T00:00:00Z', source: 'quiz', quality: 0, wrong_answer: 'a, b', word: '=1+1' },
    ])
    const [header, line] = csv.split('\r\n')
    expect(header).toBe('reviewed_at,source,direction,quality,answer_ms,wrong_answer,session_id,word,phrase')
    expect(line).toBe(`2026-11-01T00:00:00Z,quiz,,0,,"a, b",,'=1+1,`)
  })
})

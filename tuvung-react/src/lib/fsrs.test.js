import { describe, expect, it } from 'vitest'
import { DESIRED_RETENTION, intervalDays, nextState, retrievability } from './fsrs.js'

// Chuỗi tham chiếu sinh bằng ts-fsrs 5.4.2 (FSRSAlgorithm.next_state, tham số mặc định FSRS-6).
// Mỗi bước: [số ngày từ lần trước, điểm 1–4, stability mong đợi, difficulty mong đợi].
// Khi viết, đã so 24.000 bước ngẫu nhiên với ts-fsrs: sai khác lớn nhất = 0.
const REFERENCE = [
  [0, 4, 8.2956, 1],
  [1, 3, 13.48506225, 1],
  [40, 2, 69.16555549, 4.01060897],
  [1, 2, 70.77762664, 6.0091915],
  [200, 1, 3.7419912, 8.67347675],
  [200, 1, 1.39859085, 9.54920919],
  [200, 4, 13.7729394, 9.38380428],
  [40, 4, 41.97813376, 9.16312875],
  [2, 2, 42.88402241, 9.42967424],
  [0, 1, 11.88962372, 9.79776617],
  [13, 3, 17.32035523, 9.78319677],
  [13, 4, 28.02050208, 9.69597961],
]

describe('FSRS-6', () => {
  it('khớp từng bước với bản cài đặt tham chiếu ts-fsrs', () => {
    let state = null
    for (const [days, g, s, d] of REFERENCE) {
      state = nextState(state, days, g)
      expect(state.stability).toBeCloseTo(s, 7)
      expect(state.difficulty).toBeCloseTo(d, 7)
    }
  })

  it('đường quên: đúng S ngày thì khả năng nhớ còn 90%, càng lâu càng giảm', () => {
    expect(retrievability(10, 10)).toBeCloseTo(0.9, 6)
    expect(retrievability(0, 10)).toBe(1)
    expect(retrievability(30, 10)).toBeLessThan(retrievability(20, 10))
  })

  it('khoảng ôn để nhớ 90% đúng bằng stability', () => {
    expect(DESIRED_RETENTION).toBe(0.9)
    expect(intervalDays(10)).toBeCloseTo(10, 5)
  })
})

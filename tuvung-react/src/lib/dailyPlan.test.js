import { beforeEach, describe, expect, it } from 'vitest'
import { computeNextInterval } from './srs'
import { MINUTE_OPTIONS, estimateDailyMinutes, markMinutesAsked, planForMinutes, shouldAskMinutes } from './dailyPlan'

// Mô phỏng lịch ôn thật của app: mỗi ngày thêm `n` từ mới; mỗi từ có 2 chiều (Việt→Anh mở ra sau
// lần nhớ đầu tiên); mỗi lượt ôn 10% Quên, 15% Khó, 65% Tốt, 10% Dễ; KHÔNG giới hạn số thẻ ôn.
// Trả về trung bình số lượt ôn/ngày trong 30 ngày cuối của 90 ngày.
function simulateDailyLoad(n, days = 90) {
  let seed = 1
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const fresh = () => ({ ease_factor: 2.5, interval_days: 0, repetitions: 0 })
  const T0 = Date.parse('2026-01-01T00:00:00Z')
  const cards = []
  const loads = []
  for (let d = 0; d < days; d++) {
    for (let i = 0; i < n; i++) cards.push({ st: fresh(), due: d, rec: true })
    let count = 0
    let queue = cards.filter((c) => c.due < d + 1)
    for (let pass = 0; queue.length && pass < 10; pass++) {
      const again = []
      for (const c of queue) {
        const r = rnd()
        const q = r < 0.1 ? 0 : r < 0.25 ? 1 : r < 0.9 ? 2 : 3
        count++
        const now = T0 + Math.max(c.due, d) * 86_400_000
        const res = computeNextInterval(c.st, q, now)
        c.st = { ...res, last_reviewed_at: new Date(now).toISOString() }
        c.due = d + res.dueMs / 86_400_000
        if (c.due < d + 1) again.push(c)
        if (c.rec && res.repetitions > 0 && !c.opened) {
          c.opened = true
          cards.push({ st: fresh(), due: d + 1, rec: false })
        }
      }
      queue = again
    }
    loads.push(count)
  }
  const tail = loads.slice(-30)
  return tail.reduce((a, b) => a + b, 0) / tail.length
}

describe('planForMinutes', () => {
  it('mỗi mức phút: số lượt ôn thực tế khi đã vào nhịp vừa với quỹ thời gian (không vượt quá 15%)', () => {
    for (const minutes of MINUTE_OPTIONS) {
      const plan = planForMinutes(minutes)
      const load = simulateDailyLoad(plan.newCardsPerDay)
      expect(load, `${minutes} phút`).toBeLessThanOrEqual(plan.dailyGoal * 1.15)
      expect(load, `${minutes} phút`).toBeGreaterThanOrEqual(plan.dailyGoal * 0.5)
    }
  })

  it('20 từ mới/ngày (mặc định cũ) cần khoảng 47 phút mỗi ngày, gấp nhiều lần 10 phút', () => {
    expect(estimateDailyMinutes(20)).toBeGreaterThanOrEqual(40)
    expect(Math.round((simulateDailyLoad(20) * 10) / 60)).toBeGreaterThanOrEqual(40)
  })

  it('10 phút → 4 từ mới, tối đa 60 thẻ ôn, mục tiêu 60 lượt', () => {
    expect(planForMinutes(10)).toEqual({ newCardsPerDay: 4, reviewsPerDay: 60, dailyGoal: 60 })
    expect(planForMinutes(5).newCardsPerDay).toBe(2)
  })
})

describe('shouldAskMinutes', () => {
  beforeEach(() => localStorage.clear())
  it('chỉ hỏi người còn để mặc định, và chỉ hỏi một lần', () => {
    expect(shouldAskMinutes(5, 5)).toBe(true)
    expect(shouldAskMinutes(8, 5)).toBe(false)
    // Mặc định cũ 20 (lưu từ trước khi đổi) vẫn được hỏi — họ đang bị dồn nhiều nhất.
    expect(shouldAskMinutes(20, 5)).toBe(true)
    markMinutesAsked()
    expect(shouldAskMinutes(5, 5)).toBe(false)
    expect(shouldAskMinutes(20, 5)).toBe(false)
  })
})

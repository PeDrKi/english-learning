import { describe, expect, it } from 'vitest'
import i18n from '../i18n'
import {
  MAX_INTERVAL_DAYS,
  computeNextInterval,
  formatInterval,
  getSrsState,
  legacyMemoryState,
  shuffle,
  srsFieldNames,
} from './srs.js'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-10-13T08:00:00Z')
const daysAgo = (n) => new Date(NOW - n * DAY).toISOString()
const brandNew = { stability: null, difficulty: null, ease_factor: 2.5, interval_days: 0, repetitions: 0 }

describe('computeNextInterval (FSRS)', () => {
  it('thẻ mới: bốn nút cho bốn kết quả khác nhau — Quên 10 phút · Khó 1 giờ · Tốt 2 ngày · Dễ 8 ngày', () => {
    expect([0, 1, 2, 3].map((q) => formatInterval(brandNew, q, NOW))).toEqual(['10 phút', '1 giờ', '2 ngày', '8 ngày'])
  })

  it('thẻ mới: trạng thái trí nhớ khởi tạo đúng tham số mặc định FSRS-6', () => {
    expect(computeNextInterval(brandNew, 2, NOW)).toMatchObject({
      stability: 2.3065,
      repetitions: 1,
      interval_days: 2,
      dueMs: 2 * DAY,
    })
    expect(computeNextInterval(brandNew, 3, NOW)).toMatchObject({ stability: 8.2956, interval_days: 8 })
  })

  it('"Khó" ở thẻ đang học: gặp lại sau 1 giờ, vẫn là thẻ đang học (repetitions giữ 0)', () => {
    const r = computeNextInterval(brandNew, 1, NOW)
    expect(r).toMatchObject({ repetitions: 0, interval_days: 0, dueMs: 60 * 60 * 1000 })
    expect(r.stability).toBeGreaterThan(0)
  })

  it('"Quên": về thẻ đang học, gặp lại sau 10 phút, stability giảm mạnh và độ khó tăng', () => {
    const card = { stability: 30, difficulty: 5, repetitions: 4, interval_days: 30, last_reviewed_at: daysAgo(30) }
    const r = computeNextInterval(card, 0, NOW)
    expect(r).toMatchObject({ repetitions: 0, interval_days: 0, dueMs: 10 * 60 * 1000 })
    expect(r.stability).toBeLessThan(card.stability / 3)
    expect(r.difficulty).toBeGreaterThan(card.difficulty)
  })

  it('nhớ được đúng hạn: khoảng ôn tăng, Khó < Tốt < Dễ', () => {
    const card = { stability: 10, difficulty: 5, repetitions: 3, interval_days: 10, last_reviewed_at: daysAgo(10) }
    const [hard, good, easy] = [1, 2, 3].map((q) => computeNextInterval(card, q, NOW).interval_days)
    expect(hard).toBeGreaterThan(10)
    expect(hard).toBeLessThan(good)
    expect(good).toBeLessThan(easy)
    expect(computeNextInterval(card, 2, NOW).repetitions).toBe(4)
  })

  it('ôn trễ hơn lịch mà vẫn nhớ thì trí nhớ được đánh giá vững hơn (khoảng ôn kế tiếp dài hơn)', () => {
    const base = { stability: 10, difficulty: 5, repetitions: 3, interval_days: 10 }
    const onTime = computeNextInterval({ ...base, last_reviewed_at: daysAgo(10) }, 2, NOW)
    const late = computeNextInterval({ ...base, last_reviewed_at: daysAgo(30) }, 2, NOW)
    expect(late.stability).toBeGreaterThan(onTime.stability)
  })

  it('thẻ từ thời SM-2 (chưa có stability): ước lượng từ khoảng ôn cũ, không bị coi là thẻ mới', () => {
    const legacy = { ease_factor: 2.5, interval_days: 20, repetitions: 4, last_reviewed_at: daysAgo(20) }
    expect(legacyMemoryState(legacy)).toEqual({ stability: 20, difficulty: 5 })
    const r = computeNextInterval(legacy, 2, NOW)
    expect(r.repetitions).toBe(5)
    expect(r.interval_days).toBeGreaterThan(20) // không rơi về 2 ngày như thẻ mới
  })

  it('legacyMemoryState: hệ số dễ thấp → khó hơn; thẻ chưa từng thuộc → null', () => {
    expect(
      legacyMemoryState({ ease_factor: 1.3, interval_days: 3, repetitions: 2, last_reviewed_at: daysAgo(1) }),
    ).toEqual({ stability: 3, difficulty: 10 })
    expect(
      legacyMemoryState({ ease_factor: 2.5, interval_days: 0, repetitions: 0, last_reviewed_at: daysAgo(1) }),
    ).toBe(null)
  })

  it('trường trống được coi như thẻ mới', () => {
    expect(computeNextInterval({}, 2, NOW)).toMatchObject({ repetitions: 1, interval_days: 2 })
  })
})

describe('formatInterval', () => {
  it('đổi sang tháng khi từ 30 ngày trở lên', () => {
    const card = { stability: 60, difficulty: 5, repetitions: 5, interval_days: 60, last_reviewed_at: daysAgo(60) }
    expect(formatInterval(card, 2, NOW)).toMatch(/tháng$/)
  })

  it('tiếng Anh: nhãn khoảng thời gian có số ít/số nhiều', async () => {
    await i18n.changeLanguage('en')
    expect(formatInterval(brandNew, 0, NOW)).toBe('10 min')
    expect(formatInterval(brandNew, 2, NOW)).toBe('2 days')
    await i18n.changeLanguage('vi')
  })
})

describe('srsFieldNames', () => {
  it('maps "recognition" (or anything else) to the base SRS columns', () => {
    expect(srsFieldNames('recognition')).toEqual({
      ease_factor: 'ease_factor',
      stability: 'stability',
      difficulty: 'difficulty',
      interval_days: 'interval_days',
      repetitions: 'repetitions',
      due_at: 'due_at',
      last_reviewed_at: 'last_reviewed_at',
    })
    expect(srsFieldNames(undefined)).toEqual(srsFieldNames('recognition'))
  })

  it('maps "production" to the "_rev" columns', () => {
    expect(srsFieldNames('production')).toEqual({
      ease_factor: 'ease_factor_rev',
      stability: 'stability_rev',
      difficulty: 'difficulty_rev',
      interval_days: 'interval_days_rev',
      repetitions: 'repetitions_rev',
      due_at: 'due_at_rev',
      last_reviewed_at: 'last_reviewed_at_rev',
    })
  })
})

describe('getSrsState', () => {
  const word = {
    stability: 12,
    difficulty: 4,
    ease_factor: 2.1,
    interval_days: 6,
    repetitions: 3,
    last_reviewed_at: '2026-10-01T00:00:00.000Z',
    stability_rev: 3,
    difficulty_rev: 7,
    ease_factor_rev: 1.9,
    interval_days_rev: 2,
    repetitions_rev: 1,
    last_reviewed_at_rev: '2026-10-12T00:00:00.000Z',
  }

  it('reads the base columns for "recognition"', () => {
    expect(getSrsState(word, 'recognition')).toEqual({
      stability: 12,
      difficulty: 4,
      ease_factor: 2.1,
      interval_days: 6,
      repetitions: 3,
      last_reviewed_at: '2026-10-01T00:00:00.000Z',
    })
  })

  it('reads the "_rev" columns for "production", independent of the recognition state', () => {
    expect(getSrsState(word, 'production')).toEqual({
      stability: 3,
      difficulty: 7,
      ease_factor: 1.9,
      interval_days: 2,
      repetitions: 1,
      last_reviewed_at: '2026-10-12T00:00:00.000Z',
    })
  })

  it('the returned slice plugs directly into computeNextInterval', () => {
    const now = Date.parse('2026-10-13T00:00:00.000Z')
    const prod = computeNextInterval(getSrsState(word, 'production'), 2, now)
    const rec = computeNextInterval(getSrsState(word, 'recognition'), 2, now)
    expect(prod.repetitions).toBe(2)
    expect(rec.repetitions).toBe(4)
    expect(prod.stability).not.toBe(rec.stability)
  })
})

describe('shuffle', () => {
  it('returns a permutation of the same elements without mutating the input', () => {
    const original = [1, 2, 3, 4, 5]
    const originalCopy = [...original]
    const result = shuffle(original)

    expect(original).toEqual(originalCopy) // input untouched
    expect(result).toHaveLength(original.length)
    expect([...result].sort()).toEqual([...original].sort())
  })

  it('handles empty and single-element arrays', () => {
    expect(shuffle([])).toEqual([])
    expect(shuffle([1])).toEqual([1])
  })
})

describe('computeNextInterval — giới hạn khoảng ôn', () => {
  it('không bao giờ vượt MAX_INTERVAL_DAYS (BE từ chối giá trị lớn hơn)', () => {
    let card = { ...brandNew }
    let now = NOW
    for (let i = 0; i < 40; i++) {
      const r = computeNextInterval(card, 3, now) // chấm "Dễ" đúng hạn liên tục
      card = { ...r, last_reviewed_at: new Date(now).toISOString() }
      now += r.dueMs
    }
    expect(card.interval_days).toBe(MAX_INTERVAL_DAYS)
  })
})

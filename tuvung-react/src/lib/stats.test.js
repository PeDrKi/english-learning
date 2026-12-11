import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '../i18n'
import {
  computeDailyActivity,
  computeMasteryBuckets,
  computeNewIntroducedToday,
  computeQuizAccuracy,
  computeStreak,
  computeStreakInfo,
  computeTopMissedWords,
  dateKey,
  getWordIdsIntroducedToday,
  weekdayLabel,
  wordStatus,
} from './stats.js'

const NOW = new Date('2026-06-15T12:00:00Z')
const daysAgoISO = (n) => new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000).toISOString()

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('wordStatus (theo số lần học)', () => {
  it('0 lần (hoặc chưa có tiến trình) = chưa học; 1–19 = đang học; từ 20 = đã học', () => {
    expect(wordStatus({ study_count: 0 })).toBe('new')
    expect(wordStatus({ study_count: null })).toBe('new')
    expect(wordStatus({})).toBe('new')
    expect(wordStatus({ study_count: 1 })).toBe('learning')
    expect(wordStatus({ study_count: 19 })).toBe('learning')
    expect(wordStatus({ study_count: 20 })).toBe('mastered')
    expect(wordStatus({ study_count: 57 })).toBe('mastered')
  })

  it('không phụ thuộc lịch ôn: khoảng ôn dài nhưng mới học vài lần vẫn là đang học', () => {
    expect(wordStatus({ study_count: 4, repetitions: 4, interval_days: 60 })).toBe('learning')
  })
})

describe('computeMasteryBuckets', () => {
  it('tallies words into new/learning/mastered buckets', () => {
    const words = [{ study_count: 0 }, { study_count: 5 }, { study_count: 20 }, { study_count: 31 }]
    expect(computeMasteryBuckets(words)).toEqual({ new: 1, learning: 1, mastered: 2 })
  })
})

describe('computeStreak', () => {
  it('returns 0 with no review history', () => {
    expect(computeStreak([])).toBe(0)
  })

  // Đầu vào bây giờ là số lượt ôn theo NGÀY, do máy chủ gộp sẵn (GET /review-log/daily).
  const log = (...daysAgo) => daysAgo.map((n) => ({ day: dateKey(daysAgoISO(n)), count: 1 }))

  it('counts consecutive days including today', () => {
    // khoảng trống trước ngày thứ 10 → chuỗi không kéo dài tới đó
    expect(computeStreak(log(0, 1, 2, 10))).toBe(3)
  })

  it('grants a grace day: streak still counts if yesterday (not today) was studied', () => {
    expect(computeStreak(log(1, 2))).toBe(2)
  })

  it('is 0 if the most recent study day was more than 1 day ago', () => {
    expect(computeStreak(log(3))).toBe(0)
  })

  it('ngày có count = 0 (máy chủ trả về nhưng không có lượt nào) không tính là ngày có học', () => {
    expect(computeStreak([{ day: dateKey(daysAgoISO(0)), count: 0 }, ...log(1, 2)])).toBe(2)
  })

  it('ngày nghỉ phép: lỡ ĐÚNG 1 ngày kẹp giữa 2 ngày có học → chuỗi không đứt, ngày nghỉ không được cộng', () => {
    // học hôm nay, hôm qua; nghỉ 2 ngày trước; học 3 và 4 ngày trước
    expect(computeStreakInfo(log(0, 1, 3, 4))).toEqual({ streak: 4, freezesUsed: 1 })
  })

  it('nghỉ 2 ngày liền → chuỗi đứt tại đó', () => {
    expect(computeStreak(log(0, 1, 4, 5))).toBe(2)
  })

  it('mỗi 7 ngày chỉ được 1 ngày nghỉ phép', () => {
    // nghỉ ngày 2 và ngày 5 (cách nhau 3 ngày) → lần nghỉ thứ 2 làm đứt chuỗi
    expect(computeStreak(log(0, 1, 3, 4, 6, 7))).toBe(4)
    // nghỉ ngày 2 và ngày 9 (cách nhau 7 ngày) → cả 2 đều được bỏ qua
    expect(computeStreakInfo(log(0, 1, 3, 4, 5, 6, 7, 8, 10, 11))).toEqual({ streak: 10, freezesUsed: 2 })
  })

  it('ân hạn hôm nay + ngày nghỉ phép: hôm nay chưa học, hôm qua nghỉ, hôm kia có học → chuỗi vẫn còn', () => {
    expect(computeStreak(log(2, 3))).toBe(2)
  })
})

describe('computeDailyActivity', () => {
  it('returns `days` entries oldest to newest, with correct counts', () => {
    const reviewDays = [
      { day: dateKey(daysAgoISO(0)), count: 2 },
      { day: dateKey(daysAgoISO(3)), count: 1 },
    ]
    const result = computeDailyActivity(reviewDays, 7)
    expect(result).toHaveLength(7)
    expect(result[6].count).toBe(2) // last entry = today
    expect(result[3].count).toBe(1) // 3 days ago
    expect(result[1].count).toBe(0) // a day with no activity
  })
})

describe('computeQuizAccuracy', () => {
  it('sums correct/wrong across words and computes a rounded percentage', () => {
    const words = [
      { quiz_correct: 3, quiz_wrong: 1 },
      { quiz_correct: 2, quiz_wrong: 0 },
    ]
    // 5 correct / 6 total = 83.33% -> rounds to 83
    expect(computeQuizAccuracy(words)).toEqual({ correct: 5, wrong: 1, total: 6, pct: 83 })
  })

  it('returns pct: null when there is no quiz history at all', () => {
    expect(computeQuizAccuracy([{ quiz_correct: 0, quiz_wrong: 0 }])).toEqual({
      correct: 0,
      wrong: 0,
      total: 0,
      pct: null,
    })
  })
})

describe('getWordIdsIntroducedToday / computeNewIntroducedToday', () => {
  it('counts each word once even if reviewed multiple times today', () => {
    const words = [{ id: 'w1', repetitions: 1 }]
    const reviewLog = [
      { word_id: 'w1', reviewed_at: daysAgoISO(0) },
      { word_id: 'w1', reviewed_at: daysAgoISO(0) },
    ]
    expect(getWordIdsIntroducedToday(reviewLog, words)).toEqual(new Set(['w1']))
    expect(computeNewIntroducedToday(reviewLog, words)).toBe(1)
  })

  it('ignores reviews from previous days', () => {
    const words = [{ id: 'w1', repetitions: 1 }]
    const reviewLog = [{ word_id: 'w1', reviewed_at: daysAgoISO(1) }]
    expect(computeNewIntroducedToday(reviewLog, words)).toBe(0)
  })

  it('excludes words that have already graduated past repetitions <= 1', () => {
    const words = [{ id: 'w1', repetitions: 4 }]
    const reviewLog = [{ word_id: 'w1', reviewed_at: daysAgoISO(0) }]
    expect(computeNewIntroducedToday(reviewLog, words)).toBe(0)
  })

  it('still flags a word introduced today even after it lapses back to repetitions 0', () => {
    // e.g. graded "Quên" and reviewed again later the same day
    const words = [{ id: 'w1', repetitions: 0 }]
    const reviewLog = [
      { word_id: 'w1', reviewed_at: daysAgoISO(0) },
      { word_id: 'w1', reviewed_at: daysAgoISO(0) },
    ]
    expect(getWordIdsIntroducedToday(reviewLog, words).has('w1')).toBe(true)
  })

  it('ignores log entries for words that no longer exist', () => {
    const words = []
    const reviewLog = [{ word_id: 'ghost', reviewed_at: daysAgoISO(0) }]
    expect(computeNewIntroducedToday(reviewLog, words)).toBe(0)
  })
})

describe('weekdayLabel', () => {
  it('tiếng Việt giữ nguyên nhãn cũ: CN, T2…T7 (chỉ số theo Date.getDay())', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(weekdayLabel)).toEqual(['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'])
    // 15/06/2026 là thứ Hai → cột cuối của biểu đồ 7 ngày là "T2".
    const activity = computeDailyActivity([], 7)
    expect(activity.at(-1)).toMatchObject({ weekday: 1, label: 'T2' })
  })

  it('tiếng Anh: Sun, Mon…Sat', async () => {
    await i18n.changeLanguage('en')
    expect([0, 1, 6].map(weekdayLabel)).toEqual(['Sun', 'Mon', 'Sat'])
  })
})

describe('computeTopMissedWords', () => {
  const words = [
    { id: 'a', word: 'abandon', meaning: 'bỏ rơi', quiz_wrong: 3, quiz_correct: 7 },
    { id: 'b', word: 'brisk', meaning: 'nhanh nhẹn', quiz_wrong: 3, quiz_correct: 0 },
    { id: 'c', word: 'candid', meaning: 'thẳng thắn', quiz_wrong: 1, quiz_correct: 1 },
    { id: 'd', word: 'dire', meaning: 'thảm khốc', quiz_wrong: 0, quiz_correct: 5 },
    { id: 'e', word: 'elate', meaning: 'làm vui' },
  ]

  it('chỉ lấy từ đã từng sai, bỏ từ chưa sai và từ chưa có số đếm', () => {
    expect(computeTopMissedWords(words).map((m) => m.id)).toEqual(['b', 'a', 'c'])
  })

  it('bằng số lần sai thì từ có tỉ lệ sai cao hơn đứng trước', () => {
    const top = computeTopMissedWords(words)
    expect(top[0]).toMatchObject({ id: 'b', wrong: 3, total: 3, pct: 100 })
    expect(top[1]).toMatchObject({ id: 'a', wrong: 3, total: 10, pct: 30 })
  })

  it('cắt theo limit', () => {
    expect(computeTopMissedWords(words, 2).map((m) => m.id)).toEqual(['b', 'a'])
  })

  it('không có từ nào sai thì trả về danh sách rỗng', () => {
    expect(computeTopMissedWords([words[3], words[4]])).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'
import { buildStudyPlan, countDueToday, countReviewsToday, estimateMinutes, requeueForgotten } from './studyQueue'

const NOW = new Date('2026-06-15T12:00:00').getTime()
const HOUR = 3600_000
const DAY = 24 * HOUR
const iso = (ms) => new Date(ms).toISOString()

// Thẻ đang ôn (đã học ít nhất 1 lần), quá hạn `overdueDays` ngày ở chiều nhận diện.
const review = (id, overdueDays, extra = {}) => ({
  id,
  word: id,
  deck_id: 'd1',
  tags: [],
  created_at: iso(NOW - 100 * DAY),
  repetitions: 2,
  due_at: iso(NOW - overdueDays * DAY),
  repetitions_rev: 0,
  due_at_rev: iso(NOW + 100 * DAY),
  ...extra,
})
// Từ mới (chưa học lần nào), thêm cách đây `ageDays` ngày.
const fresh = (id, ageDays, extra = {}) => ({
  id,
  word: id,
  deck_id: 'd1',
  tags: [],
  created_at: iso(NOW - ageDays * DAY),
  repetitions: 0,
  due_at: iso(NOW - ageDays * DAY),
  repetitions_rev: 0,
  due_at_rev: iso(NOW - ageDays * DAY),
  ...extra,
})
const plan = (opts) => buildStudyPlan({ reviewLog: [], now: NOW, ...opts })
const ids = (p) => p.session.map((x) => x.id)

describe('buildStudyPlan — phiên ngắn', () => {
  it('mỗi phiên chỉ sessionSize thẻ; phần còn lại báo ở remainingToday', () => {
    const words = Array.from({ length: 25 }, (_, i) => review(`r${i}`, i + 1))
    const p = plan({ words, sessionSize: 10 })
    expect(p.session).toHaveLength(10)
    expect(p.remainingToday).toBe(15)
  })

  it('ít thẻ hơn 1 phiên → lấy hết, không còn gì lại', () => {
    const p = plan({ words: [review('a', 1), review('b', 2)], sessionSize: 10 })
    expect(p.session).toHaveLength(2)
    expect(p.remainingToday).toBe(0)
  })

  it('thẻ quá hạn LÂU NHẤT lên trước', () => {
    const p = plan({ words: [review('moi-qua-han', 1), review('qua-han-lau', 30), review('giua', 7)] })
    expect(ids(p)).toEqual(['qua-han-lau', 'giua', 'moi-qua-han'])
  })

  it('cứ 3 thẻ ôn lại chen 1 từ mới; từ mới thêm trước học trước', () => {
    const words = [
      ...Array.from({ length: 6 }, (_, i) => review(`r${i}`, 10 - i)),
      fresh('n-moi-them', 1),
      fresh('n-them-lau', 5),
    ]
    expect(ids(plan({ words }))).toEqual(['r0', 'r1', 'r2', 'n-them-lau', 'r3', 'r4', 'r5', 'n-moi-them'])
  })

  it('không có thẻ ôn lại → phiên toàn từ mới', () => {
    expect(ids(plan({ words: [fresh('a', 2), fresh('b', 1)] }))).toEqual(['a', 'b'])
  })

  it('thẻ chưa đến hạn không vào phiên', () => {
    expect(plan({ words: [review('chua-den-han', -1)] }).session).toEqual([])
  })
})

describe('buildStudyPlan — giới hạn mỗi ngày', () => {
  it('giới hạn thẻ ôn lại: lấy thẻ quá hạn lâu nhất, phần còn lại để dành ngày sau', () => {
    const words = Array.from({ length: 30 }, (_, i) => review(`r${i}`, i + 1))
    const p = plan({ words, reviewsPerDay: 12, sessionSize: 10 })
    expect(p.session).toHaveLength(10)
    expect(p.remainingToday).toBe(2)
    expect(p.reviewDeferred).toBe(18)
    expect(ids(p)[0]).toBe('r29') // quá hạn 30 ngày
  })

  it('thẻ ôn lại đã làm hôm nay được trừ vào giới hạn — đếm theo THẺ, không theo lượt', () => {
    const words = [review('xong', -1), ...Array.from({ length: 10 }, (_, i) => review(`r${i}`, i + 1))]
    const reviewLog = [
      // cùng 1 thẻ chấm "Quên" rồi ôn lại 3 lần trong phiên → vẫn chỉ tính 1 thẻ
      { word_id: 'xong', direction: 'recognition', reviewed_at: iso(NOW - HOUR) },
      { word_id: 'xong', direction: 'recognition', reviewed_at: iso(NOW - HOUR / 2) },
      { word_id: 'xong', direction: 'recognition', reviewed_at: iso(NOW - HOUR / 4) },
      // hôm qua → không tính
      { word_id: 'r0', direction: 'recognition', reviewed_at: iso(NOW - DAY) },
    ]
    const p = plan({ words, reviewLog, reviewsPerDay: 5 })
    expect(p.session).toHaveLength(4)
    expect(p.reviewDeferred).toBe(6)
  })

  it('ignoreReviewCap: người học chủ động học thêm → bỏ giới hạn ôn lại, vẫn giữ cỡ phiên', () => {
    const words = Array.from({ length: 30 }, (_, i) => review(`r${i}`, i + 1))
    const p = plan({ words, reviewsPerDay: 10, sessionSize: 10, ignoreReviewCap: true })
    expect(p.session).toHaveLength(10)
    expect(p.remainingToday).toBe(20)
    expect(p.reviewDeferred).toBe(0)
  })

  it('giới hạn từ mới: phần vượt để dành hôm sau; ignoreReviewCap không nới giới hạn này', () => {
    const words = Array.from({ length: 8 }, (_, i) => fresh(`n${i}`, 8 - i))
    const p = plan({ words, newCardsPerDay: 3, ignoreReviewCap: true })
    expect(ids(p)).toEqual(['n0', 'n1', 'n2'])
    expect(p.newToday).toBe(3)
    expect(p.newSkipped).toBe(5)
  })

  it('từ mới đã học hôm nay chiếm suất từ mới và được coi là thẻ đang ôn', () => {
    const words = [fresh('da-hoc', 3, { repetitions: 1, due_at: iso(NOW - HOUR) }), fresh('n1', 2), fresh('n2', 1)]
    const reviewLog = [{ word_id: 'da-hoc', direction: 'recognition', reviewed_at: iso(NOW - 2 * HOUR) }]
    const p = plan({ words, reviewLog, newCardsPerDay: 2 })
    expect(p.newToday).toBe(2) // 1 đã học + 1 suất còn lại
    expect(p.newSkipped).toBe(1)
    expect(ids(p)).toContain('da-hoc')
  })
})

describe('buildStudyPlan — bộ lọc & chiều học', () => {
  const words = [
    review('a', 3, { deck_id: 'd1', tags: ['Khó nhớ'] }),
    review('b', 2, { deck_id: 'd2' }),
    review('c', 1, { deck_id: 'd1', due_at_rev: iso(NOW - DAY) }),
  ]

  it('lọc theo chủ đề và nhãn (không phân biệt hoa/thường)', () => {
    expect(ids(plan({ words, deckFilter: 'd2' }))).toEqual(['b'])
    expect(ids(plan({ words, tagFilter: 'khó nhớ' }))).toEqual(['a'])
  })

  it('lọc cả chương: gồm từ của mọi chủ đề trong chương đó', () => {
    const decks = [
      { id: 'd1', chapter_id: 'c1' },
      { id: 'd2', chapter_id: 'c2' },
    ]
    // 'c' đến hạn cả 2 chiều nên có 2 thẻ — so theo tập từ.
    expect(new Set(ids(plan({ words, decks, deckFilter: 'chapter:c1' })))).toEqual(new Set(['a', 'c']))
    expect(ids(plan({ words, decks, deckFilter: 'chapter:c2' }))).toEqual(['b'])
    expect(ids(plan({ words, decks, deckFilter: 'chapter:khong-co' }))).toEqual([])
  })

  it('chiều Việt→Anh chỉ gồm từ đã học chiều Anh→Việt và đến hạn chiều đó', () => {
    expect(plan({ words, directionFilter: 'production' }).session).toEqual([{ id: 'c', direction: 'production' }])
    const neverLearned = fresh('n', 1)
    expect(plan({ words: [neverLearned], directionFilter: 'production' }).session).toEqual([])
  })

  it('cả 2 chiều: 1 từ đến hạn cả 2 chiều tạo 2 lượt ôn', () => {
    const p = plan({ words })
    expect(
      p.session
        .filter((x) => x.id === 'c')
        .map((x) => x.direction)
        .toSorted(),
    ).toEqual(['production', 'recognition'])
  })
})

describe('requeueForgotten — thẻ "Quên" quay lại trong cùng phiên', () => {
  const q = (...list) => list.map((id) => ({ id, direction: 'recognition' }))

  it('thẻ đầu hàng quay lại sau 3 thẻ khác, đếm số lần quay lại', () => {
    const out = requeueForgotten(q('a', 'b', 'c', 'd', 'e'))
    expect(out.map((x) => x.id)).toEqual(['b', 'c', 'd', 'a', 'e'])
    expect(out[3].requeues).toBe(1)
    expect(requeueForgotten(out.toSpliced(0, 3)).at(-1).requeues).toBe(2)
  })

  it('hàng đợi ngắn → đặt xuống cuối; chỉ còn 1 thẻ → vẫn là thẻ đó', () => {
    expect(requeueForgotten(q('a', 'b')).map((x) => x.id)).toEqual(['b', 'a'])
    expect(requeueForgotten(q('a')).map((x) => x.id)).toEqual(['a'])
    expect(requeueForgotten([])).toEqual([])
  })

  it('không sửa hàng đợi cũ (state React)', () => {
    const original = q('a', 'b')
    requeueForgotten(original)
    expect(original.map((x) => x.id)).toEqual(['a', 'b'])
    expect(original[0].requeues).toBeUndefined()
  })
})

describe('tiện ích', () => {
  it('countReviewsToday đếm mọi lượt chấm thẻ trong hôm nay', () => {
    const log = [{ reviewed_at: iso(NOW) }, { reviewed_at: iso(NOW - HOUR) }, { reviewed_at: iso(NOW - DAY) }]
    expect(countReviewsToday(log, NOW)).toBe(2)
    expect(countReviewsToday([], NOW)).toBe(0)
  })

  it('estimateMinutes: khoảng 10 giây mỗi thẻ, tối thiểu 1 phút', () => {
    expect(estimateMinutes(3)).toBe(1)
    expect(estimateMinutes(10)).toBe(2)
    expect(estimateMinutes(20)).toBe(3)
  })
})

describe('countDueToday — con số "còn bao nhiêu hôm nay" dùng chung cho huy hiệu và Thống kê', () => {
  it('bằng đúng số thẻ tab Học đưa ra: áp giới hạn từ mới và thẻ ôn mỗi ngày', () => {
    const words = [
      ...Array.from({ length: 120 }, (_, i) => review(`r${i}`, i + 1)),
      ...Array.from({ length: 30 }, (_, i) => fresh(`n${i}`, i + 1)),
    ]
    const opts = { words, reviewLog: [], now: NOW, newCardsPerDay: 20, reviewsPerDay: 100 }
    expect(countDueToday(opts)).toBe(120)
    const p = buildStudyPlan({ ...opts, sessionSize: 10 })
    expect(countDueToday(opts)).toBe(p.session.length + p.remainingToday)
  })

  it('thẻ đã ôn hôm nay trừ vào giới hạn; đủ giới hạn thì về 0', () => {
    const words = Array.from({ length: 5 }, (_, i) => review(`r${i}`, i + 1))
    const reviewLog = [{ word_id: 'x', direction: 'recognition', reviewed_at: iso(NOW - HOUR) }]
    expect(countDueToday({ words, reviewLog, now: NOW, newCardsPerDay: 20, reviewsPerDay: 3 })).toBe(2)
    expect(countDueToday({ words, reviewLog, now: NOW, newCardsPerDay: 20, reviewsPerDay: 1 })).toBe(0)
  })
})

describe('lượt Quiz / Chính tả / câu giao tiếp', () => {
  const today = iso(NOW - HOUR)
  it('tính vào mục tiêu ngày nhưng KHÔNG trừ suất thẻ ôn hay suất từ mới của tab Học', () => {
    const words = [...Array.from({ length: 5 }, (_, i) => review(`r${i}`, i + 1)), fresh('n0', 1)]
    const reviewLog = [
      { word_id: 'r0', direction: 'recognition', source: 'quiz', reviewed_at: today },
      { word_id: 'n0', direction: 'recognition', source: 'quiz', reviewed_at: today },
      { word_id: 'r1', direction: 'production', source: 'spelling', reviewed_at: today },
      { word_id: null, phrase_id: 'p1', direction: 'recognition', reviewed_at: today },
    ]
    expect(countReviewsToday(reviewLog, NOW)).toBe(4)
    const p = buildStudyPlan({ words, reviewLog, now: NOW, reviewsPerDay: 5, newCardsPerDay: 1, sessionSize: 20 })
    expect(p.session).toHaveLength(6) // đủ 5 thẻ ôn + 1 từ mới, như chưa làm quiz
  })
})

describe('countDueToday khớp buildStudyPlan với dữ liệu ngẫu nhiên', () => {
  it('200 bộ dữ liệu ngẫu nhiên: đếm nhanh = số thẻ tab Học đưa ra', () => {
    let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let round = 0; round < 200; round++) {
      const words = Array.from({ length: 1 + Math.floor(rnd() * 60) }, (_, i) => {
        const reps = rnd() < 0.3 ? 0 : 1 + Math.floor(rnd() * 4)
        return {
          id: `w${i}`,
          word: `w${i}`,
          deck_id: 'd1',
          tags: [],
          created_at: iso(NOW - rnd() * 50 * DAY),
          repetitions: reps,
          due_at: iso(NOW + (rnd() - 0.6) * 10 * DAY),
          due_at_rev: iso(NOW + (rnd() - 0.6) * 10 * DAY),
        }
      })
      const reviewLog = words
        .filter(() => rnd() < 0.2)
        .map((w) => ({
          word_id: w.id,
          direction: rnd() < 0.5 ? 'recognition' : 'production',
          source: rnd() < 0.3 ? 'quiz' : 'study',
          reviewed_at: iso(NOW - rnd() * 2 * DAY),
        }))
      const opts = {
        words,
        reviewLog,
        now: NOW,
        newCardsPerDay: Math.floor(rnd() * 10),
        reviewsPerDay: Math.floor(rnd() * 40),
      }
      expect(countDueToday(opts)).toBe(buildStudyPlan({ ...opts, sessionSize: Infinity }).session.length)
    }
  })
})

import { beforeEach, describe, expect, it } from 'vitest'
import {
  buildRounds,
  candidateWords,
  formatTime,
  meaningOf,
  newGame,
  readBest,
  roundTiles,
  saveBest,
  starsFor,
} from './matchGame'

const w = (id, word, meaning, over = {}) => ({ id, word, meaning, meaning_en: '', ...over })
const NOW = Date.parse('2026-11-07T00:00:00Z')

describe('candidateWords', () => {
  const words = [
    w('a', 'apple', 'quả táo', { meaning_en: 'a fruit', quiz_wrong: 3, quiz_correct: 1 }),
    w('b', 'book', 'sách', { lapses: 2 }),
    w('c', 'cat', 'con mèo', { repetitions: 2, due_at: '2026-11-06T00:00:00Z' }),
    w('d', 'dog', '', { meaning_en: 'an animal' }),
  ]

  it('kiểu nghĩa tiếng Việt / tiếng Anh: chỉ lấy từ có nghĩa tương ứng', () => {
    expect(candidateWords(words, { mode: 'vi' }).map((x) => x.id)).toEqual(['a', 'b', 'c'])
    expect(candidateWords(words, { mode: 'en' }).map((x) => x.id)).toEqual(['a', 'd'])
  })

  it('nguồn: từ hay quên / đến hạn hôm nay', () => {
    expect(candidateWords(words, { source: 'weak' }).map((x) => x.id)).toEqual(['a', 'b'])
    expect(candidateWords(words, { source: 'due', now: NOW }).map((x) => x.id)).toEqual(['c'])
  })
})

describe('buildRounds', () => {
  it('mỗi ván tối đa 6 cặp; 14 từ → 6 + 6 + 2', () => {
    const many = Array.from({ length: 14 }, (_, i) => w(`id${i}`, `word${i}`, `nghĩa ${i}`))
    expect(buildRounds(many, 'vi').map((r) => r.length)).toEqual([6, 6, 2])
  })

  it('trong một ván không có 2 nghĩa trùng nhau hay 2 từ trùng chữ — từ đụng hàng dời sang ván khác', () => {
    const words = [
      w('1', 'big', 'to'),
      w('2', 'large', 'To'), // trùng nghĩa với "big"
      w('3', 'small', 'nhỏ'),
      w('4', 'Big', 'lớn'), // trùng chữ với "big"
    ]
    const rounds = buildRounds(words, 'vi')
    for (const r of rounds) {
      expect(new Set(r.map((x) => meaningOf(x, 'vi').toLowerCase())).size).toBe(r.length)
      expect(new Set(r.map((x) => x.word.toLowerCase())).size).toBe(r.length)
    }
    expect(rounds.flat()).toHaveLength(4)
  })
})

it('roundTiles: mỗi từ đúng 2 thẻ (từ + nghĩa) cùng pairId', () => {
  const tiles = roundTiles([w('a', 'apple', 'quả táo'), w('b', 'book', 'sách')], 'vi')
  expect(tiles).toHaveLength(4)
  expect(
    tiles
      .filter((t) => t.pairId === 'a')
      .map((t) => [t.side, t.text])
      .toSorted(),
  ).toEqual([
    ['meaning', 'quả táo'],
    ['word', 'apple'],
  ])
})

it('newGame: lấy tối đa số cặp đã chọn', () => {
  const many = Array.from({ length: 40 }, (_, i) => w(`id${i}`, `word${i}`, `nghĩa ${i}`))
  expect(newGame(many, 30, 'vi').flat()).toHaveLength(30)
  expect(newGame(many.slice(0, 4), 30, 'vi').flat()).toHaveLength(4)
})

it('sao và định dạng thời gian', () => {
  expect([starsFor(0), starsFor(1), starsFor(2), starsFor(3)]).toEqual([3, 2, 2, 1])
  expect(formatTime(65_400)).toBe('1:05')
  expect(formatTime(0)).toBe('0:00')
})

describe('kỷ lục', () => {
  beforeEach(() => localStorage.clear())
  it('chỉ ghi khi nhanh hơn; riêng theo kiểu ghép + số cặp', () => {
    expect(readBest('vi', 6)).toBeNull()
    expect(saveBest('vi', 6, 30_000)).toBe(true)
    expect(saveBest('vi', 6, 40_000)).toBe(false)
    expect(saveBest('vi', 6, 20_000)).toBe(true)
    expect(readBest('vi', 6)).toBe(20_000)
    expect(readBest('en', 6)).toBeNull()
  })
})

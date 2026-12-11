import { useEffect } from 'react'
import { act, render, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DataProvider } from './DataContext'
import { useData } from './useData'

// Nhập file / thêm hàng loạt: phải chia lô theo giới hạn BE và bỏ riêng dòng lỗi, không để 1
// dòng hỏng (hay file quá lớn) làm hỏng cả lần nhập.

const toast = vi.fn()
const auth = { user: { id: 'u1' } }
vi.mock('./useAuth', () => ({ useAuth: () => auth }))
vi.mock('./useToast', () => ({ useToast: () => toast }))

let seq = 0
vi.mock('../api/decksApi', () => ({
  listDecks: vi.fn(async () => ({ data: [], error: null })),
  insertDecks: vi.fn(async (payloads) => ({ data: payloads.map((p) => ({ id: `d${++seq}`, ...p })), error: null })),
}))
vi.mock('../api/chaptersApi', () => ({ listChapters: vi.fn(async () => ({ data: [], error: null })) }))
vi.mock('../api/wordsApi', () => ({
  listWords: vi.fn(async () => ({ data: [], error: null })),
  insertWords: vi.fn(async (rows) => ({ data: rows.map((r) => ({ id: `w${++seq}`, ...r })), error: null })),
}))
vi.mock('../api/progressApi', () => ({ listMyProgress: vi.fn(async () => ({ data: [], error: null })) }))
vi.mock('../api/reviewLogApi', () => ({
  listRecentReviewLog: vi.fn(async () => ({ data: [], error: null })),
  listReviewDays: vi.fn(async () => ({ data: [], error: null })),
}))
import * as decksApi from '../api/decksApi'
import * as wordsApi from '../api/wordsApi'

// Component chỉ chuyển giá trị context ra ngoài qua callback (sau mỗi lần render).
function Grab({ onValue }) {
  const data = useData()
  useEffect(() => onValue(data))
  return null
}
let ctx
const keep = (value) => {
  ctx = value
}
async function setup() {
  render(
    <DataProvider>
      <Grab onValue={keep} />
    </DataProvider>,
  )
  await waitFor(() => expect(wordsApi.listWords).toHaveBeenCalled())
}
const row = (i, extra = {}) => ({ word: `w${i}`, meaning: `nghĩa ${i}`, deck: '', tags: [], ...extra })

beforeEach(() => {
  vi.clearAllMocks()
  seq = 0
})

describe('importWords', () => {
  it('1.200 từ → gửi 3 lô (500 + 500 + 200), nhập đủ', async () => {
    await setup()
    let result
    await act(async () => {
      result = await ctx.importWords(Array.from({ length: 1200 }, (_, i) => row(i)))
    })
    expect(wordsApi.insertWords.mock.calls.map(([rows]) => rows.length)).toEqual([500, 500, 200])
    expect(result).toMatchObject({ imported: 1200, skipped: 0, decksCreated: 0 })
  })

  it('dòng vượt giới hạn bị bỏ riêng; nhãn quá dài bị lọc; các dòng khác vẫn vào', async () => {
    await setup()
    let result
    await act(async () => {
      result = await ctx.importWords([
        row(1, { tags: ['ok', 'x'.repeat(60)], pos: 'danh từ; v; lạ' }),
        row(2, { word: 'x'.repeat(250) }),
        row(3),
      ])
    })
    const sent = wordsApi.insertWords.mock.calls[0][0]
    expect(sent.map((r) => r.word)).toEqual(['w1', 'w3'])
    expect(sent[0].tags).toEqual(['ok'])
    expect(sent[0].pos).toEqual(['noun', 'verb']) // tên tiếng Việt/viết tắt → mã, tên lạ bị bỏ
    expect(sent[1].pos).toEqual([])
    expect(sent[0]).not.toHaveProperty('user_id')
    expect(result).toMatchObject({ imported: 2, skipped: 1, decksCreated: 0 })
  })

  it('không tạo chủ đề cho những dòng bị bỏ qua (tránh chủ đề rỗng)', async () => {
    await setup()
    await act(async () => {
      await ctx.importWords([row(1, { deck: 'Có' }), row(2, { deck: 'Rỗng', meaning: '' })])
    })
    expect(decksApi.insertDecks).toHaveBeenCalledTimes(1)
    expect(decksApi.insertDecks.mock.calls[0][0].map((d) => d.name)).toEqual(['Có'])
    expect(wordsApi.insertWords.mock.calls[0][0][0].deck_id).toBe('d1')
  })

  it('1 lô lỗi → dừng, giữ số đã nhập và báo lỗi', async () => {
    await setup()
    wordsApi.insertWords
      .mockImplementationOnce(async (rows) => ({ data: rows.map((r, i) => ({ id: `ok${i}`, ...r })), error: null }))
      .mockImplementationOnce(async () => ({ data: null, error: { message: 'Máy chủ gặp lỗi' } }))
    let result
    await act(async () => {
      result = await ctx.importWords(Array.from({ length: 1200 }, (_, i) => row(i)))
    })
    expect(wordsApi.insertWords).toHaveBeenCalledTimes(2)
    expect(result).toMatchObject({ imported: 500, skipped: 700, decksCreated: 0 })
    expect(toast).toHaveBeenCalledWith('Lỗi nhập từ: Máy chủ gặp lỗi', 'error')
  })
})

describe('bulkAddWords', () => {
  it('chia lô và bỏ riêng dòng quá dài', async () => {
    await setup()
    let result
    const rows = [...Array.from({ length: 700 }, (_, i) => row(i)), row(999, { meaning: 'x'.repeat(1001) })]
    await act(async () => {
      result = await ctx.bulkAddWords(rows, 'deck-1')
    })
    expect(wordsApi.insertWords.mock.calls.map(([r]) => r.length)).toEqual([500, 200])
    expect(wordsApi.insertWords.mock.calls[0][0][0].deck_id).toBe('deck-1')
    expect(result).toEqual({ imported: 700, skipped: 1 })
  })
})

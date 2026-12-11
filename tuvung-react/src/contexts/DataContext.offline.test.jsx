import { useEffect } from 'react'
import { act, render, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DataProvider } from './DataContext'
import { useData } from './useData'

// Học khi mất mạng: kết quả học không gửi được phải vào hàng đợi (không mất, không chặn việc
// học), tự gửi lại khi có mạng; mở app lúc mất mạng thì hiện bản sao lưu trên máy.

const toast = vi.fn()
const auth = { user: { id: 'u1' } }
vi.mock('./useAuth', () => ({ useAuth: () => auth }))
vi.mock('./useToast', () => ({ useToast: () => toast }))

// Kho trên máy giả (thay IndexedDB) — 1 Map trong bộ nhớ.
const store = new Map()
vi.mock('../lib/offlineStore', () => ({
  offlineGet: vi.fn(async (key) => store.get(key) ?? null),
  offlineSet: vi.fn(async (key, value) => void store.set(key, structuredClone(value))),
  snapshotKey: (id) => `snapshot:${id}`,
  outboxKey: (id) => `outbox:${id}`,
}))

const NETWORK = { code: 'network_error', message: 'Không kết nối được máy chủ', status: 0 }
const ok = (data) => ({ data, error: null })
const down = () => ({ data: null, error: NETWORK })

vi.mock('../api/decksApi', () => ({ listDecks: vi.fn() }))
vi.mock('../api/chaptersApi', () => ({ listChapters: vi.fn(async () => ({ data: [], error: null })) }))
vi.mock('../api/wordsApi', () => ({ listWords: vi.fn() }))
vi.mock('../api/progressApi', () => ({ listMyProgress: vi.fn(), upsertProgress: vi.fn() }))
vi.mock('../api/reviewLogApi', () => ({
  listRecentReviewLog: vi.fn(),
  listReviewDays: vi.fn(),
  insertReviewLogEntry: vi.fn(),
}))
import * as decksApi from '../api/decksApi'
import * as wordsApi from '../api/wordsApi'
import * as progressApi from '../api/progressApi'
import * as reviewLogApi from '../api/reviewLogApi'

const WORD = { id: 'w1', word: 'apple', meaning: 'táo', deck_id: null }

function serverOnline() {
  decksApi.listDecks.mockResolvedValue(ok([]))
  // GET /words trả kèm luôn tiến trình học (không còn gọi GET /progress khi tải).
  wordsApi.listWords.mockResolvedValue(ok([{ ...WORD, repetitions: 0 }]))
  reviewLogApi.listRecentReviewLog.mockResolvedValue(ok([]))
  reviewLogApi.listReviewDays.mockResolvedValue(ok([]))
  progressApi.upsertProgress.mockResolvedValue(ok({}))
  reviewLogApi.insertReviewLogEntry.mockResolvedValue(ok({}))
}
function serverDown() {
  for (const fn of [decksApi.listDecks, wordsApi.listWords]) fn.mockResolvedValue(down())
  reviewLogApi.listRecentReviewLog.mockResolvedValue(down())
  reviewLogApi.listReviewDays.mockResolvedValue(down())
  progressApi.upsertProgress.mockResolvedValue(down())
  reviewLogApi.insertReviewLogEntry.mockResolvedValue(down())
}

function Grab({ onValue }) {
  const data = useData()
  useEffect(() => onValue(data))
  return null
}
let ctx
async function setup() {
  render(
    <DataProvider>
      <Grab
        onValue={(value) => {
          ctx = value
        }}
      />
    </DataProvider>,
  )
  await waitFor(() => expect(ctx.loaded).toBe(true))
}

beforeEach(() => {
  vi.clearAllMocks()
  store.clear()
  ctx = null
})

describe('DataContext — học khi mất mạng', () => {
  it('mất mạng giữa buổi học: kết quả vào hàng đợi, UI vẫn cập nhật, chỉ báo 1 lần', async () => {
    serverOnline()
    await setup()
    expect(ctx.offline).toBe(false)

    serverDown()
    let result
    await act(async () => {
      result = await ctx.updateWord('w1', { repetitions: 1, due_at: '2030-01-01T00:00:00.000Z' })
      await ctx.logReview('w1', 2, 'recognition')
      await ctx.updateWord('w1', { repetitions: 2 })
    })
    expect(result).toEqual({ ok: true }) // việc học không bị chặn
    expect(ctx.words[0].repetitions).toBe(2)
    expect(ctx.words[0].study_count).toBe(1) // số lần học cộng ngay, không chờ máy chủ
    expect(ctx.offline).toBe(true)
    expect(ctx.pendingSyncCount).toBe(1) // 1 lượt ôn = 1 mục tiến trình + 1 dòng nhật ký, hiển thị là 1 kết quả
    expect(toast).toHaveBeenCalledTimes(1)
    // hàng đợi đã được lưu xuống máy
    expect(store.get('outbox:u1')).toHaveLength(2)
  })

  it('có mạng lại: gửi hết hàng đợi (tiến trình đã gộp + nhật ký kèm giờ ôn thật) rồi hết trạng thái ngoại tuyến', async () => {
    serverOnline()
    await setup()
    serverDown()
    await act(async () => {
      await ctx.updateWord('w1', { repetitions: 1 })
      await ctx.updateWord('w1', { repetitions: 2, ease_factor: 2.6 })
      await ctx.logReview('w1', 3, 'production')
    })
    progressApi.upsertProgress.mockClear()
    reviewLogApi.insertReviewLogEntry.mockClear()

    serverOnline()
    await act(async () => {
      window.dispatchEvent(new Event('online'))
    })
    await waitFor(() => expect(ctx.pendingSyncCount).toBe(0))
    await waitFor(() => expect(ctx.offline).toBe(false))

    expect(progressApi.upsertProgress).toHaveBeenCalledTimes(1)
    expect(progressApi.upsertProgress).toHaveBeenCalledWith({ word_id: 'w1', repetitions: 2, ease_factor: 2.6 })
    const [entry, options] = reviewLogApi.insertReviewLogEntry.mock.calls[0]
    expect(entry).toMatchObject({ word_id: 'w1', quality: 3, direction: 'production' })
    expect(options.reviewedAt).toBe(entry.reviewed_at)
    expect(store.get('outbox:u1')).toEqual([])
  })

  it('mở app lúc mất mạng: hiện bản sao lưu trên máy + đè kết quả còn chờ gửi, không báo lỗi tải', async () => {
    store.set('snapshot:u1', {
      decks: [{ id: 'd1', name: 'Chủ đề cũ' }],
      words: [{ ...WORD, repetitions: 0 }],
      reviewLog: [],
    })
    store.set('outbox:u1', [{ type: 'progress', wordId: 'w1', fields: { repetitions: 4 } }])
    serverDown()
    await setup()

    expect(ctx.offline).toBe(true)
    expect(ctx.decks.map((d) => d.name)).toEqual(['Chủ đề cũ'])
    expect(ctx.words[0].repetitions).toBe(4)
    expect(ctx.pendingSyncCount).toBe(1)
    expect(toast).not.toHaveBeenCalled()
  })

  it('mở app lúc mất mạng mà CHƯA có bản sao → loadError (AppShell hiện trang "Chưa kết nối được"), không ghi đè gì xuống máy', async () => {
    serverDown()
    await setup()
    expect(ctx.loadError?.code).toBe('network_error')
    expect(ctx.isEmpty).toBe(false) // không rơi vào màn "tài khoản trống"
    expect(toast).not.toHaveBeenCalled()
    expect(ctx.words).toEqual([])
    await new Promise((resolve) => setTimeout(resolve, 900)) // quá thời gian gom lưu bản sao
    expect(store.has('snapshot:u1')).toBe(false)
  })

  it('máy chủ từ chối hẳn 1 kết quả (từ đã bị xoá → 404) → bỏ mục đó, không kẹt hàng đợi', async () => {
    store.set('outbox:u1', [
      { type: 'progress', wordId: 'da-xoa', fields: { repetitions: 1 } },
      { type: 'progress', wordId: 'w1', fields: { repetitions: 3 } },
    ])
    serverOnline()
    progressApi.upsertProgress.mockImplementation(async ({ word_id }) =>
      word_id === 'da-xoa'
        ? { data: null, error: { code: 'not_found', message: 'Không tìm thấy từ.', status: 404 } }
        : ok({}),
    )
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await setup()
    expect(progressApi.upsertProgress).toHaveBeenCalledTimes(2)
    expect(ctx.pendingSyncCount).toBe(0)
    expect(ctx.offline).toBe(false)
  })

  it('có mạng nhưng CHẬM: vẽ ngay bằng bản sao trên máy, dữ liệu máy chủ về thì thay vào', async () => {
    store.set('snapshot:u1', {
      decks: [{ id: 'd1', name: 'Chủ đề cũ' }],
      words: [{ ...WORD, meaning: 'táo (bản cũ)', repetitions: 0 }],
      reviewLog: [],
    })
    // Máy chủ "treo" cho tới khi test tự giải phóng — mô phỏng mạng chậm.
    let release
    const slow = new Promise((resolve) => {
      release = resolve
    })
    decksApi.listDecks.mockReturnValue(slow.then(() => ok([{ id: 'd1', name: 'Chủ đề mới' }])))
    wordsApi.listWords.mockReturnValue(slow.then(() => ok([{ ...WORD, meaning: 'quả táo', repetitions: 7 }])))
    reviewLogApi.listRecentReviewLog.mockReturnValue(slow.then(() => ok([])))
    reviewLogApi.listReviewDays.mockReturnValue(slow.then(() => ok([])))

    render(
      <DataProvider>
        <Grab
          onValue={(value) => {
            ctx = value
          }}
        />
      </DataProvider>,
    )

    // Chưa có gì từ máy chủ mà app đã dùng được, với nội dung của bản sao.
    await waitFor(() => expect(ctx.loaded).toBe(true))
    expect(ctx.words[0].meaning).toBe('táo (bản cũ)')
    expect(ctx.decks[0].name).toBe('Chủ đề cũ')
    expect(ctx.offline).toBe(false) // vẫn đang có mạng — không được hiện dấu ngoại tuyến

    await act(async () => {
      release()
      await slow
    })
    await waitFor(() => expect(ctx.words[0].meaning).toBe('quả táo'))
    expect(ctx.words[0].repetitions).toBe(7)
    expect(ctx.decks[0].name).toBe('Chủ đề mới')
    expect(toast).not.toHaveBeenCalled()
  })

  it('bản sao trên máy rỗng → không vẽ sớm, chờ máy chủ như cũ', async () => {
    store.set('snapshot:u1', { decks: [], words: [], reviewLog: [] })
    serverOnline()
    await setup()
    expect(ctx.words[0].meaning).toBe('táo')
  })

  it('tải thành công → lưu bản sao xuống máy để lần sau mở được khi mất mạng', async () => {
    serverOnline()
    await setup()
    await waitFor(() => expect(store.get('snapshot:u1')?.words).toHaveLength(1), { timeout: 3000 })
  })
})

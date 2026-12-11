import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
vi.mock('./apiClient', () => ({ api: { get: (...a) => get(...a) } }))
import { fetchAllPages } from './paging'

beforeEach(() => get.mockReset())

describe('fetchAllPages', () => {
  it('đi hết các trang theo next_cursor và ghép lại đúng thứ tự', async () => {
    get
      .mockResolvedValueOnce({ data: { items: [1, 2], next_cursor: 'c 1' }, error: null })
      .mockResolvedValueOnce({ data: { items: [3, 4], next_cursor: 'c2' }, error: null })
      .mockResolvedValueOnce({ data: { items: [5], next_cursor: null }, error: null })
    expect(await fetchAllPages('/words', 2)).toEqual({ data: [1, 2, 3, 4, 5], error: null })
    expect(get.mock.calls.map((c) => c[0])).toEqual([
      '/words?limit=2',
      '/words?limit=2&cursor=c%201',
      '/words?limit=2&cursor=c2',
    ])
  })

  it('1 trang lỗi → trả lỗi, không trả danh sách thiếu', async () => {
    const error = { code: 'network_error', message: 'x', status: 0 }
    get
      .mockResolvedValueOnce({ data: { items: [1], next_cursor: 'c1' }, error: null })
      .mockResolvedValueOnce({ data: null, error })
    expect(await fetchAllPages('/words', 1)).toEqual({ data: null, error })
  })

  it('BE cũ trả thẳng mảng → dùng luôn', async () => {
    get.mockResolvedValueOnce({ data: [1, 2, 3], error: null })
    expect(await fetchAllPages('/progress')).toEqual({ data: [1, 2, 3], error: null })
    expect(get).toHaveBeenCalledTimes(1)
  })
})

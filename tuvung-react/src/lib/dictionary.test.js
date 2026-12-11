import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { lookupWord } from './dictionary'

const ok = (body) => ({ ok: true, status: 200, json: async () => body })
const reasonOf = (promise) =>
  promise.then(
    () => 'resolved',
    (e) => e.reason,
  )

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('lookupWord — phân biệt từng kiểu hỏng của từ điển ngoài', () => {
  it('tìm thấy → trả IPA/âm thanh/câu ví dụ, link "//" được thêm https:', async () => {
    fetch.mockResolvedValue(
      ok([
        {
          word: 'apple',
          phonetics: [{ text: '/ˈæp.əl/' }, { audio: '//ssl.gstatic.com/a.mp3' }],
          meanings: [{ definitions: [{ definition: 'a fruit', example: 'An apple a day.' }] }],
        },
      ]),
    )
    await expect(lookupWord('apple')).resolves.toEqual({
      word: 'apple',
      ipa: '/ˈæp.əl/',
      audioUrl: 'https://ssl.gstatic.com/a.mp3',
      example: 'An apple a day.',
      englishDefinition: 'a fruit',
      pos: [],
    })
  })

  it('gom từ loại của mọi mục trả về, đổi sang mã của app, bỏ tên lạ và trùng', async () => {
    fetch.mockResolvedValue(
      ok([
        { word: 'run', meanings: [{ partOfSpeech: 'verb' }, { partOfSpeech: 'noun' }] },
        { word: 'run', meanings: [{ partOfSpeech: 'verb' }, { partOfSpeech: 'something-new' }, {}] },
      ]),
    )
    expect((await lookupWord('run')).pos).toEqual(['verb', 'noun'])
  })

  it('404 → not_found', async () => {
    fetch.mockResolvedValue({ ok: false, status: 404, json: async () => ({ title: 'No Definitions Found' }) })
    expect(await reasonOf(lookupWord('zzqx'))).toBe('not_found')
  })

  it('trả mảng rỗng → not_found', async () => {
    fetch.mockResolvedValue(ok([]))
    expect(await reasonOf(lookupWord('zzqx'))).toBe('not_found')
  })

  it.each([500, 502, 429])('máy chủ từ điển trả %i → unavailable (KHÔNG nói "không có từ này")', async (status) => {
    fetch.mockResolvedValue({ ok: false, status, json: async () => ({}) })
    expect(await reasonOf(lookupWord('apple'))).toBe('unavailable')
  })

  it('trả nội dung không phải JSON → unavailable', async () => {
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => JSON.parse('<html>') })
    expect(await reasonOf(lookupWord('apple'))).toBe('unavailable')
  })

  it('trình duyệt báo đang mất mạng → offline, không gọi fetch', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    expect(await reasonOf(lookupWord('apple'))).toBe('offline')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('fetch ném lỗi mạng khi trình duyệt vẫn tưởng có mạng → unavailable', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))
    expect(await reasonOf(lookupWord('apple'))).toBe('unavailable')
  })

  it('dịch vụ treo không trả lời → huỷ sau thời hạn và báo timeout', async () => {
    vi.useFakeTimers()
    fetch.mockImplementation(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
        }),
    )
    const result = reasonOf(lookupWord('apple', { timeoutMs: 8000 }))
    await vi.advanceTimersByTimeAsync(8000)
    expect(await result).toBe('timeout')
  })
})

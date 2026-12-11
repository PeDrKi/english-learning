import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useOutbox } from './useOutbox'

vi.mock('../api/progressApi', () => ({ upsertProgress: vi.fn() }))
vi.mock('../api/phrasesApi', () => ({ updatePhraseProgress: vi.fn() }))
vi.mock('../api/reviewLogApi', () => ({ insertReviewLogEntry: vi.fn() }))
vi.mock('../lib/offlineStore', () => ({
  offlineGet: vi.fn(async () => null),
  offlineSet: vi.fn(async () => true),
  outboxKey: (id) => `outbox:${id}`,
}))
import * as phrasesApi from '../api/phrasesApi'
import * as progressApi from '../api/progressApi'
import * as reviewLogApi from '../api/reviewLogApi'

beforeEach(() => vi.resetAllMocks())

describe('useOutbox — gửi lại kết quả của câu giao tiếp', () => {
  it('mục của câu đi đúng API tiến trình câu, nhật ký mang phrase_id + giờ ôn thật', async () => {
    phrasesApi.updatePhraseProgress.mockResolvedValue({ error: null })
    reviewLogApi.insertReviewLogEntry.mockResolvedValue({ error: null })
    const { result } = renderHook(() => useOutbox())
    await act(async () => result.current.loadOutbox('u1'))
    act(() => {
      result.current.queuePhraseProgress('p1', { repetitions: 1 })
      result.current.queueReview({ phrase_id: 'p1', quality: 3, reviewed_at: 't0' })
    })
    expect(result.current.pendingSyncCount).toBe(1)
    let done
    await act(async () => {
      done = await result.current.flushOutbox()
    })
    expect(done).toBe(true)
    expect(phrasesApi.updatePhraseProgress).toHaveBeenCalledWith('p1', { repetitions: 1 })
    expect(progressApi.upsertProgress).not.toHaveBeenCalled()
    expect(reviewLogApi.insertReviewLogEntry).toHaveBeenCalledWith(
      { phrase_id: 'p1', quality: 3, reviewed_at: 't0' },
      { reviewedAt: 't0' },
    )
    expect(result.current.pendingSyncCount).toBe(0)
  })

  it('vẫn mất mạng → giữ mục của câu lại để gửi sau', async () => {
    phrasesApi.updatePhraseProgress.mockResolvedValue({ error: { code: 'network_error', status: 0 } })
    const { result } = renderHook(() => useOutbox())
    await act(async () => result.current.loadOutbox('u1'))
    act(() => result.current.queuePhraseProgress('p1', { repetitions: 1 }))
    let done
    await act(async () => {
      done = await result.current.flushOutbox()
    })
    expect(done).toBe(false)
    expect(result.current.offline).toBe(true)
    expect(result.current.outboxRef.current).toEqual([
      { type: 'phraseProgress', phraseId: 'p1', fields: { repetitions: 1 } },
    ])
  })
})

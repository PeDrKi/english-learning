import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PhrasesProvider } from './PhrasesContext'
import { usePhrases } from './usePhrases'

let decks = []
// Object ổn định giữa các lần render — giống user thật từ AuthContext.
const auth = { user: { id: 'u1' } }
const toast = vi.fn()
vi.mock('./useAuth', () => ({ useAuth: () => auth }))
vi.mock('./useToast', () => ({ useToast: () => toast }))
let offline = false
const queuePhraseGrade = vi.fn()
const queueReview = vi.fn()
const withPendingPhraseProgress = (list) => list
vi.mock('./useData', () => ({
  useData: () => ({ decks, offline, queuePhraseGrade, queueReview, withPendingPhraseProgress }),
}))
vi.mock('../api/phrasesApi', () => ({ listPhrases: vi.fn(), updatePhraseProgress: vi.fn() }))
vi.mock('../api/reviewLogApi', () => ({ insertReviewLogEntry: vi.fn() }))
vi.mock('../lib/offlineStore', () => ({
  offlineGet: vi.fn(async () => null),
  offlineSet: vi.fn(async () => true),
  phrasesKey: (id) => `phrases:${id}`,
}))
import * as phrasesApi from '../api/phrasesApi'
import * as reviewLogApi from '../api/reviewLogApi'
import * as offlineStore from '../lib/offlineStore'

const NET = { code: 'network_error', status: 0, message: 'offline' }

function Harness() {
  const { phrases } = usePhrases()
  return <div data-testid="deck">{phrases.map((p) => `${p.id}:${p.deck_id}`).join(',')}</div>
}
const renderIt = () =>
  render(
    <PhrasesProvider>
      <Harness />
    </PhrasesProvider>,
  )

beforeEach(() => {
  vi.resetAllMocks() // xoá cả hàng đợi mockResolvedValueOnce còn sót từ test trước
  decks = [{ id: 'd1' }, { id: 'd2' }]
  offline = false
  offlineStore.offlineGet.mockResolvedValue(null)
  offlineStore.offlineSet.mockResolvedValue(true)
})

describe('PhrasesContext — đồng bộ khi chủ đề biến mất', () => {
  it('chủ đề đang được câu giao tiếp tham chiếu bị xoá → tải lại từ server (deck_id mới = null)', async () => {
    phrasesApi.listPhrases
      .mockResolvedValueOnce({ data: [{ id: 'p1', deck_id: 'd1' }], error: null })
      .mockResolvedValueOnce({ data: [{ id: 'p1', deck_id: null }], error: null })
    const { rerender } = renderIt()
    await waitFor(() => expect(screen.getByTestId('deck')).toHaveTextContent('p1:d1'))

    decks = [{ id: 'd2' }] // d1 bị xoá
    rerender(
      <PhrasesProvider>
        <Harness />
      </PhrasesProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('deck')).toHaveTextContent('p1:null'))
    expect(phrasesApi.listPhrases).toHaveBeenCalledTimes(2)
  })

  it('chủ đề KHÔNG được câu nào dùng biến mất → không gọi lại server', async () => {
    phrasesApi.listPhrases.mockResolvedValue({ data: [{ id: 'p1', deck_id: 'd1' }], error: null })
    const { rerender } = renderIt()
    await waitFor(() => expect(screen.getByTestId('deck')).toHaveTextContent('p1:d1'))
    decks = [{ id: 'd1' }]
    rerender(
      <PhrasesProvider>
        <Harness />
      </PhrasesProvider>,
    )
    await new Promise((r) => setTimeout(r, 20))
    expect(phrasesApi.listPhrases).toHaveBeenCalledTimes(1)
  })
})

describe('PhrasesContext — ôn câu khi mất mạng', () => {
  // renderHook: test gọi thẳng gradePhrase và đọc danh sách câu qua result.current.
  const renderGrader = () => renderHook(() => usePhrases(), { wrapper: PhrasesProvider })
  const listOf = (result) => result.current.phrases.map((p) => `${p.id}:${p.repetitions ?? 0}`).join(',')

  it('mất mạng lúc mở app → hiện bản sao trên máy thay vì danh sách rỗng, không toast lỗi', async () => {
    phrasesApi.listPhrases.mockResolvedValue({ data: null, error: NET })
    offlineStore.offlineGet.mockResolvedValue([{ id: 'p1', repetitions: 2 }])
    const { result } = renderGrader()
    await waitFor(() => expect(listOf(result)).toContain('p1:2'))
    expect(offlineStore.offlineGet).toHaveBeenCalledWith('phrases:u1')
    expect(toast).not.toHaveBeenCalled()
  })

  it('tải được → lưu bản sao danh sách xuống máy', async () => {
    phrasesApi.listPhrases.mockResolvedValue({ data: [{ id: 'p1' }], error: null })
    renderGrader()
    await waitFor(() => expect(offlineStore.offlineSet).toHaveBeenCalledWith('phrases:u1', [{ id: 'p1' }]), {
      timeout: 2000,
    })
  })

  it('chấm câu lúc mất mạng → xếp hàng tiến trình + nhật ký, giữ kết quả trên màn, không báo lỗi', async () => {
    phrasesApi.listPhrases.mockResolvedValue({ data: [{ id: 'p1', repetitions: 0 }], error: null })
    phrasesApi.updatePhraseProgress.mockResolvedValue({ data: null, error: NET })
    const { result } = renderGrader()
    await waitFor(() => expect(listOf(result)).toContain('p1:0'))
    let ok
    await act(async () => {
      ok = await result.current.gradePhrase('p1', { quality: 3, repetitions: 1, due_at: 'later' })
    })
    expect(ok).toBe(true)
    expect(queuePhraseGrade).toHaveBeenCalledWith('p1', { repetitions: 1, due_at: 'later' })
    expect(queueReview).toHaveBeenCalledWith(expect.objectContaining({ phrase_id: 'p1', quality: 3 }))
    expect(queueReview.mock.calls[0][0].reviewed_at).toEqual(expect.any(String))
    expect(reviewLogApi.insertReviewLogEntry).not.toHaveBeenCalled()
    expect(toast).not.toHaveBeenCalled()
    expect(listOf(result)).toContain('p1:1')
  })

  it('lỗi KHÔNG phải mất mạng (VD câu đã bị xoá) → báo lỗi, không xếp hàng', async () => {
    phrasesApi.listPhrases.mockResolvedValue({ data: [{ id: 'p1' }], error: null })
    phrasesApi.updatePhraseProgress.mockResolvedValue({ data: null, error: { status: 404, message: 'gone' } })
    const { result } = renderGrader()
    await waitFor(() => expect(listOf(result)).toContain('p1'))
    let ok
    await act(async () => {
      ok = await result.current.gradePhrase('p1', { quality: 1, repetitions: 0 })
    })
    expect(ok).toBe(false)
    expect(queuePhraseGrade).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith(expect.any(String), 'error')
  })

  it('lưu tiến trình được nhưng mất mạng đúng lúc ghi nhật ký → chỉ xếp hàng nhật ký', async () => {
    phrasesApi.listPhrases.mockResolvedValue({ data: [{ id: 'p1' }], error: null })
    phrasesApi.updatePhraseProgress.mockResolvedValue({ data: {}, error: null })
    reviewLogApi.insertReviewLogEntry.mockResolvedValue({ data: null, error: NET })
    const { result } = renderGrader()
    await waitFor(() => expect(listOf(result)).toContain('p1'))
    await act(async () => {
      await result.current.gradePhrase('p1', { quality: 2, repetitions: 1 })
    })
    expect(queuePhraseGrade).not.toHaveBeenCalled()
    expect(queueReview).toHaveBeenCalledWith(expect.objectContaining({ phrase_id: 'p1', quality: 2 }))
  })

  it('có mạng lại (DataContext hết ngoại tuyến) → tải lại thay bản sao', async () => {
    offline = true
    phrasesApi.listPhrases
      .mockResolvedValueOnce({ data: null, error: NET })
      .mockResolvedValueOnce({ data: [{ id: 'p1', repetitions: 5 }], error: null })
    offlineStore.offlineGet.mockResolvedValue([{ id: 'p1', repetitions: 2 }])
    const { result, rerender } = renderGrader()
    await waitFor(() => expect(listOf(result)).toContain('p1:2'))
    offline = false
    rerender()
    await waitFor(() => expect(listOf(result)).toContain('p1:5'))
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ExplorePanel from './ExplorePanel'

const api = vi.hoisted(() => ({
  listPublicDecks: vi.fn(),
  getPublicDeck: vi.fn(),
  followDeck: vi.fn(),
  unfollowDeck: vi.fn(),
  copyDeck: vi.fn(),
  listComments: vi.fn(),
  addComment: vi.fn(),
  deleteComment: vi.fn(),
  listMySuggestions: vi.fn(),
  listDeckSuggestions: vi.fn(),
  createSuggestion: vi.fn(),
  listNotifications: vi.fn(),
  markNotificationsRead: vi.fn(),
  reportContent: vi.fn(),
}))
vi.mock('../api/communityApi', () => api)
const refreshAll = vi.fn().mockResolvedValue()
const toast = vi.fn()
vi.mock('../contexts/useData', () => ({ useData: () => ({ refreshAll }) }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

const fruit = {
  id: 'd1',
  name: 'Trái cây',
  color: '#C9A15E',
  description: 'Từ vựng trái cây',
  is_public: true,
  owner_name: null,
  owner_tag: '3FA2',
  mine: false,
  followed: false,
  word_count: 1,
  follower_count: 4,
}

beforeEach(() => {
  vi.clearAllMocks()
  api.listPublicDecks.mockResolvedValue({ data: [fruit], error: null })
  api.getPublicDeck.mockResolvedValue({
    data: {
      ...fruit,
      words: [{ id: 'w1', word: 'banana', meaning: 'quả chuối', meaning_en: 'a long fruit', example: '' }],
    },
    error: null,
  })
  api.followDeck.mockResolvedValue({ data: { ...fruit, followed: true }, error: null })
  api.copyDeck.mockResolvedValue({ data: { deck: { id: 'new' }, words_copied: 1 }, error: null })
  api.listComments.mockResolvedValue({ data: [], error: null })
  api.listMySuggestions.mockResolvedValue({ data: [], error: null })
  api.listDeckSuggestions.mockResolvedValue({ data: [], error: null })
  api.listNotifications.mockResolvedValue({ data: { unread: 0, items: [] }, error: null })
})

describe('ExplorePanel', () => {
  it('liệt kê chủ đề công khai kèm tên công khai, số từ, số người lưu', async () => {
    render(<ExplorePanel />)
    expect(await screen.findByText('Trái cây')).toBeInTheDocument()
    expect(screen.getByText(/của Người học #3FA2/)).toBeInTheDocument()
    expect(screen.getByText(/4 người đã lưu/)).toBeInTheDocument()
  })

  it('tìm kiếm gửi từ khoá lên API', async () => {
    const user = userEvent.setup()
    render(<ExplorePanel />)
    await screen.findByText('Trái cây')
    await user.type(screen.getByRole('searchbox'), 'ielts')
    await vi.waitFor(() => expect(api.listPublicDecks).toHaveBeenLastCalledWith('ielts'))
  })

  it('mở chủ đề: xem từ; "Lưu vào thư viện" gọi API rồi tải lại dữ liệu học', async () => {
    const user = userEvent.setup()
    render(<ExplorePanel />)
    await user.click(await screen.findByText('Trái cây'))
    expect(await screen.findByText('banana')).toBeInTheDocument()
    expect(screen.getByText('a long fruit')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Lưu vào thư viện' }))
    expect(api.followDeck).toHaveBeenCalledWith('d1')
    await vi.waitFor(() => expect(refreshAll).toHaveBeenCalled())
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('Đã lưu "Trái cây"'), 'success')
  })

  it('"Sao chép" tạo bản riêng và báo số từ đã chép', async () => {
    const user = userEvent.setup()
    render(<ExplorePanel />)
    await user.click(await screen.findByText('Trái cây'))
    await user.click(await screen.findByRole('button', { name: 'Sao chép' }))
    expect(api.copyDeck).toHaveBeenCalledWith('d1')
    await vi.waitFor(() =>
      expect(toast).toHaveBeenCalledWith('Đã sao chép "Trái cây" (1 từ) thành chủ đề của bạn.', 'success'),
    )
  })

  it('chủ đề của chính mình: không có nút lưu/sao chép', async () => {
    api.getPublicDeck.mockResolvedValue({ data: { ...fruit, mine: true, words: [] }, error: null })
    const user = userEvent.setup()
    render(<ExplorePanel />)
    await user.click(await screen.findByText('Trái cây'))
    await screen.findByText('Chủ đề này chưa có từ nào')
    expect(screen.queryByRole('button', { name: 'Lưu vào thư viện' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sao chép' })).not.toBeInTheDocument()
  })

  it('chủ đề có nhận xét chung và nút nhận xét theo từng từ (kèm số lượng)', async () => {
    api.getPublicDeck.mockResolvedValue({
      data: {
        ...fruit,
        comment_count: 2,
        words: [{ id: 'w1', word: 'banana', meaning: 'quả chuối', comment_count: 3 }],
      },
      error: null,
    })
    // Luồng nhận xét chung tải về đúng 2 nhận xét (khớp số đếm của chủ đề).
    const c = { body: 'x', created_at: '2026-10-30T10:00:00Z', author_name: 'A', mine: false }
    api.listComments.mockImplementation(async (_deckId, wordId) => ({
      data: wordId
        ? []
        : [
            { ...c, id: 'c1' },
            { ...c, id: 'c2' },
          ],
      error: null,
    }))
    const user = userEvent.setup()
    render(<ExplorePanel />)
    await user.click(await screen.findByText('Trái cây'))
    expect(await screen.findByRole('heading', { name: 'Nhận xét chung (2)' })).toBeInTheDocument()
    const wordBtn = screen.getByRole('button', { name: '💬 Nhận xét (3)' })
    await user.click(wordBtn)
    await vi.waitFor(() => expect(api.listComments).toHaveBeenCalledWith('d1', 'w1'))
  })

  it('thông báo: hiện số chưa đọc, mở ra thì đánh dấu đã đọc, bấm thông báo mở đúng chủ đề', async () => {
    api.listNotifications.mockResolvedValue({
      data: {
        unread: 1,
        items: [
          {
            id: 'n1',
            type: 'comment',
            deck_id: 'd1',
            payload: { deck_name: 'Trái cây' },
            created_at: '2026-10-31T01:00:00Z',
            read_at: null,
            actor_name: null,
            actor_tag: 'AB12',
          },
        ],
      },
      error: null,
    })
    api.markNotificationsRead.mockResolvedValue({ data: null, error: null })
    const user = userEvent.setup()
    render(<ExplorePanel />)
    await user.click(await screen.findByText('Thông báo'))
    expect(api.markNotificationsRead).toHaveBeenCalled()
    await user.click(screen.getByText('Người học #AB12 đã nhận xét ở "Trái cây"'))
    expect(await screen.findByText('banana')).toBeInTheDocument()
  })

  it('báo cáo chủ đề của người khác', async () => {
    api.reportContent.mockResolvedValue({ data: { ok: true }, error: null })
    const user = userEvent.setup()
    render(<ExplorePanel />)
    await user.click(await screen.findByText('Trái cây'))
    await user.click(await screen.findByRole('button', { name: '🚩 Báo cáo' }))
    await user.type(screen.getByLabelText('Lý do (không bắt buộc)'), 'spam')
    await user.click(screen.getByRole('button', { name: 'Gửi báo cáo' }))
    expect(api.reportContent).toHaveBeenCalledWith('deck', 'd1', 'spam')
  })

  it('chủ đề nhóm hiện "của nhóm <tên nhóm>" thay vì tên một người', async () => {
    api.listPublicDecks.mockResolvedValue({ data: [{ ...fruit, group_name: 'Lớp B1' }], error: null })
    render(<ExplorePanel />)
    expect(await screen.findByText(/của nhóm Lớp B1/)).toBeInTheDocument()
    expect(screen.queryByText(/Người học #3FA2/)).not.toBeInTheDocument()
  })
})

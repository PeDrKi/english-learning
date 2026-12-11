import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ShareDeckDialog from './ShareDeckDialog'

const api = vi.hoisted(() => ({ publishDeck: vi.fn(), unpublishDeck: vi.fn() }))
vi.mock('../api/communityApi', () => api)
const refreshAll = vi.fn().mockResolvedValue()
vi.mock('../contexts/useData', () => ({ useData: () => ({ refreshAll }) }))
vi.mock('../contexts/useToast', () => ({ useToast: () => vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
  api.publishDeck.mockResolvedValue({ data: {}, error: null })
  api.unpublishDeck.mockResolvedValue({ data: { revoked: 0 }, error: null })
})

describe('ShareDeckDialog', () => {
  it('chưa công khai: phải đồng ý điều khoản mới bấm Chia sẻ được; gửi kèm mô tả', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<ShareDeckDialog deck={{ id: 'd1', name: 'Trái cây', is_public: false }} onClose={onClose} />)
    const share = screen.getByRole('button', { name: 'Chia sẻ' })
    expect(share).toBeDisabled()
    await user.type(screen.getByLabelText('Mô tả (không bắt buộc)'), ' 20 loại quả ')
    await user.click(screen.getByRole('checkbox'))
    await user.click(share)
    expect(api.publishDeck).toHaveBeenCalledWith('d1', '20 loại quả')
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(refreshAll).toHaveBeenCalled()
  })

  it('đang công khai có người lưu: ngừng chia sẻ mặc định KHÔNG thu hồi; tick thì thu hồi', async () => {
    const deck = { id: 'd1', name: 'Trái cây', is_public: true, follower_count: 3 }
    const user = userEvent.setup()
    const { unmount } = render(<ShareDeckDialog deck={deck} onClose={vi.fn()} />)
    expect(screen.getByText('Đang có 3 người lưu chủ đề này.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ngừng chia sẻ' }))
    expect(api.unpublishDeck).toHaveBeenCalledWith('d1', { revokeFollowers: false })
    unmount()

    render(<ShareDeckDialog deck={deck} onClose={vi.fn()} />)
    await user.click(screen.getByRole('checkbox', { name: /Thu hồi luôn với 3 người/ }))
    await user.click(screen.getByRole('button', { name: 'Ngừng chia sẻ' }))
    expect(api.unpublishDeck).toHaveBeenLastCalledWith('d1', { revokeFollowers: true })
  })

  it('chủ đề nhóm: cảnh báo mọi từ (kể cả của thành viên) sẽ công khai', () => {
    render(<ShareDeckDialog deck={{ id: 'g1', name: 'Lớp B1', group_id: 'grp', is_public: false }} onClose={vi.fn()} />)
    expect(screen.getByText(/kể cả từ do thành viên thêm/)).toBeInTheDocument()
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from '../i18n'
import CommentsThread from './CommentsThread'

const api = vi.hoisted(() => ({ listComments: vi.fn(), addComment: vi.fn(), deleteComment: vi.fn() }))
vi.mock('../api/communityApi', () => api)
const toast = vi.fn()
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => () => Promise.resolve(true) }))

const byOther = {
  id: 'c1',
  word_id: null,
  body: 'Hay quá',
  created_at: '2026-10-30T10:00:00Z',
  author_name: null,
  author_tag: '3FA2',
  mine: false,
  can_delete: false,
}

beforeEach(async () => {
  vi.clearAllMocks()
  await i18n.changeLanguage('vi')
  api.listComments.mockResolvedValue({ data: [byOther], error: null })
  api.addComment.mockResolvedValue({
    data: { ...byOther, id: 'c2', body: 'Cảm ơn', mine: true, can_delete: true },
    error: null,
  })
  api.deleteComment.mockResolvedValue({ data: null, error: null })
})

describe('CommentsThread', () => {
  it('hiện tên ẩn danh theo ngôn ngữ giao diện (không phải chuỗi tiếng Việt cố định từ máy chủ)', async () => {
    const { unmount } = render(<CommentsThread deckId="d1" />)
    expect(await screen.findByText('Người học #3FA2')).toBeInTheDocument()
    unmount()
    await i18n.changeLanguage('en')
    render(<CommentsThread deckId="d1" />)
    expect(await screen.findByText('Learner #3FA2')).toBeInTheDocument()
  })

  it('gửi nhận xét cho đúng từ, thêm vào cuối luồng, báo số nhận xét; xoá được nhận xét của mình', async () => {
    const onCountChange = vi.fn()
    const user = userEvent.setup()
    render(<CommentsThread deckId="d1" wordId="w1" onCountChange={onCountChange} />)
    await screen.findByText('Hay quá')
    expect(api.listComments).toHaveBeenCalledWith('d1', 'w1')
    expect(screen.queryByRole('button', { name: 'Xoá nhận xét' })).not.toBeInTheDocument() // của người khác

    await user.type(screen.getByLabelText('Nhận xét cho từ này'), 'Cảm ơn')
    await user.click(screen.getByRole('button', { name: 'Gửi' }))
    expect(api.addComment).toHaveBeenCalledWith('d1', 'Cảm ơn', 'w1')
    expect(await screen.findByText('Bạn')).toBeInTheDocument()
    expect(onCountChange).toHaveBeenLastCalledWith(2)

    await user.click(screen.getByRole('button', { name: 'Xoá nhận xét' }))
    expect(api.deleteComment).toHaveBeenCalledWith('c2')
    await vi.waitFor(() => expect(onCountChange).toHaveBeenLastCalledWith(1))
  })

  it('máy chủ từ chối (VD chưa xác nhận email): báo lỗi, giữ nguyên nội dung đang gõ', async () => {
    api.addComment.mockResolvedValue({
      data: null,
      error: { code: 'email_not_verified', message: 'Hãy xác nhận email của bạn trước khi nhận xét.', status: 403 },
    })
    const user = userEvent.setup()
    render(<CommentsThread deckId="d1" />)
    await screen.findByText('Hay quá')
    await user.type(screen.getByLabelText('Nhận xét cho chủ đề'), 'Góp ý')
    await user.click(screen.getByRole('button', { name: 'Gửi' }))
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('xác nhận email'), 'error')
    expect(screen.getByLabelText('Nhận xét cho chủ đề')).toHaveValue('Góp ý')
  })
})

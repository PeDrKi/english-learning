import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ModerationSection from './ModerationSection'

const api = vi.hoisted(() => ({ listReports: vi.fn(), closeReport: vi.fn(), moderate: vi.fn() }))
vi.mock('../api/communityApi', () => api)
vi.mock('../contexts/useToast', () => ({ useToast: () => vi.fn() }))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => () => Promise.resolve(true) }))

const report = {
  id: 'r1',
  target_type: 'comment',
  target_id: 'c1',
  reason: 'xúc phạm',
  status: 'open',
  created_at: '2026-10-31T01:00:00Z',
  reporter_name: 'Lan',
  reporter_tag: '1111',
  target: {
    title: 'Trái cây',
    text: 'nội dung xấu',
    deck_id: 'd1',
    owner_id: 'u9',
    owner_name: null,
    owner_tag: '9999',
    owner_blocked: false,
    hidden: false,
  },
}

beforeEach(() => {
  vi.clearAllMocks()
  api.listReports.mockResolvedValue({ data: [report], error: null })
  api.moderate.mockResolvedValue({ data: null, error: null })
  api.closeReport.mockResolvedValue({ data: null, error: null })
})

describe('ModerationSection', () => {
  it('hiện báo cáo kèm nội dung bị báo cáo, người báo cáo, người tạo', async () => {
    render(<ModerationSection />)
    expect(await screen.findByText('nội dung xấu')).toBeInTheDocument()
    expect(screen.getByText(/Báo cáo bởi Lan/)).toBeInTheDocument()
    expect(screen.getByText('Người tạo: Người học #9999')).toBeInTheDocument()
    expect(screen.getByText('💬 xúc phạm')).toBeInTheDocument()
  })

  it('ẩn nhận xét, chặn người tạo, đóng báo cáo gọi đúng API', async () => {
    const user = userEvent.setup()
    render(<ModerationSection />)
    await user.click(await screen.findByRole('button', { name: 'Ẩn nội dung' }))
    expect(api.moderate).toHaveBeenCalledWith('comments', 'c1', 'hide')
    await user.click(screen.getByRole('button', { name: 'Chặn người tạo' }))
    expect(api.moderate).toHaveBeenCalledWith('users', 'u9', 'block')
    await user.click(screen.getByRole('button', { name: 'Bỏ qua' }))
    expect(api.closeReport).toHaveBeenCalledWith('r1', 'dismissed')
  })

  it('lọc theo trạng thái gọi lại API', async () => {
    const user = userEvent.setup()
    render(<ModerationSection />)
    await screen.findByText('nội dung xấu')
    await user.selectOptions(screen.getByLabelText('Lọc báo cáo'), 'all')
    await vi.waitFor(() => expect(api.listReports).toHaveBeenLastCalledWith('all'))
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AccountModal from './AccountModal'

const changePassword = vi.fn()
const deleteAccount = vi.fn()
const updateDisplayName = vi.fn()
const toast = vi.fn()
const listSessions = vi.fn()
const revokeSession = vi.fn()
const revokeOtherSessions = vi.fn()

vi.mock('../contexts/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'me@x.com', display_name: null },
    changePassword,
    deleteAccount,
    updateDisplayName,
  }),
}))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => () => Promise.resolve(true) }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))
vi.mock('../api/authApi', () => ({
  listSessions: (...a) => listSessions(...a),
  revokeSession: (...a) => revokeSession(...a),
  revokeOtherSessions: (...a) => revokeOtherSessions(...a),
}))

const CHROME_WIN = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/126.0 Safari/537.36'
const SAFARI_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Version/17.5 Mobile Safari/604.1'
const sessions = [
  {
    id: 's1',
    user_agent: CHROME_WIN,
    created_at: '2026-01-01T00:00:00Z',
    last_active_at: '2026-01-02T00:00:00Z',
    current: true,
  },
  {
    id: 's2',
    user_agent: SAFARI_IPHONE,
    created_at: '2026-01-01T00:00:00Z',
    last_active_at: '2026-01-02T00:00:00Z',
    current: false,
  },
]

beforeEach(() => {
  vi.clearAllMocks()
  listSessions.mockResolvedValue({ data: sessions, error: null })
  revokeSession.mockResolvedValue({ data: null, error: null })
  revokeOtherSessions.mockResolvedValue({ data: { revoked: 1 }, error: null })
})

describe('AccountModal', () => {
  it('đổi tên hiển thị: nút Lưu chỉ bật khi tên khác tên đang dùng; lưu xong báo thành công', async () => {
    updateDisplayName.mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<AccountModal onClose={() => {}} />)
    const input = screen.getByLabelText('Tên của bạn')
    const save = screen.getByRole('button', { name: 'Lưu tên' })
    expect(save).toBeDisabled()
    await user.type(input, '   ')
    expect(save).toBeDisabled() // chỉ có khoảng trắng = vẫn là "chưa đặt tên"
    await user.type(input, 'Lan')
    await user.click(save)
    expect(updateDisplayName).toHaveBeenCalledWith('   Lan')
    expect(toast).toHaveBeenCalledWith('Đã lưu tên hiển thị.', 'success')
  })

  it('hiện email và danh sách thiết bị; chỉ thiết bị KHÁC mới có nút Đăng xuất', async () => {
    render(<AccountModal onClose={() => {}} />)
    expect(screen.getByText('me@x.com')).toBeInTheDocument()
    const current = (await screen.findByText('Chrome trên Windows')).closest('li')
    expect(within(current).getByText('Thiết bị này')).toBeInTheDocument()
    expect(within(current).queryByRole('button', { name: 'Đăng xuất' })).not.toBeInTheDocument()
    const other = screen.getByText('Safari trên iPhone').closest('li')
    expect(within(other).getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument()
  })

  it('bấm Đăng xuất ở 1 thiết bị → gọi revokeSession và bỏ thiết bị đó khỏi danh sách', async () => {
    const user = userEvent.setup()
    render(<AccountModal onClose={() => {}} />)
    const other = (await screen.findByText('Safari trên iPhone')).closest('li')
    await user.click(within(other).getByRole('button', { name: 'Đăng xuất' }))
    expect(revokeSession).toHaveBeenCalledWith('s2')
    expect(screen.queryByText('Safari trên iPhone')).not.toBeInTheDocument()
  })

  it('đổi mật khẩu: 2 mật khẩu mới không khớp → báo lỗi, không gọi API', async () => {
    const user = userEvent.setup()
    render(<AccountModal onClose={() => {}} />)
    await user.type(screen.getByLabelText('Mật khẩu hiện tại'), 'matkhaucu1')
    await user.type(screen.getByLabelText('Mật khẩu mới'), 'matkhaumoi1')
    await user.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'matkhaukhac')
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(screen.getByText('Hai mật khẩu mới chưa khớp nhau.')).toBeInTheDocument()
    expect(changePassword).not.toHaveBeenCalled()
  })

  it('đổi mật khẩu hợp lệ → gọi changePassword(cũ, mới) và xoá trắng form', async () => {
    changePassword.mockResolvedValue()
    const user = userEvent.setup()
    render(<AccountModal onClose={() => {}} />)
    await user.type(screen.getByLabelText('Mật khẩu hiện tại'), 'matkhaucu1')
    await user.type(screen.getByLabelText('Mật khẩu mới'), 'matkhaumoi1')
    await user.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'matkhaumoi1')
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(changePassword).toHaveBeenCalledWith('matkhaucu1', 'matkhaumoi1')
    expect(screen.getByLabelText('Mật khẩu hiện tại')).toHaveValue('')
  })

  it('xoá tài khoản: phải mở form, nhập mật khẩu rồi xác nhận mới gọi deleteAccount', async () => {
    deleteAccount.mockRejectedValue(new Error('Mật khẩu không đúng.'))
    const user = userEvent.setup()
    render(<AccountModal onClose={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Xoá tài khoản…' }))
    await user.type(screen.getByLabelText('Nhập mật khẩu để xác nhận'), 'saimatkhau')
    await user.click(screen.getByRole('button', { name: 'Xoá vĩnh viễn' }))
    expect(deleteAccount).toHaveBeenCalledWith('saimatkhau')
    expect(await screen.findByText('Mật khẩu không đúng.')).toBeInTheDocument()
  })
})

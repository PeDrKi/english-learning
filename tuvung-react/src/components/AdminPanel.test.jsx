import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AdminPanel from './AdminPanel'

const toast = vi.fn()
const listUsers = vi.fn()
const setUserRole = vi.fn()
const setUserDisabled = vi.fn()
const deleteUser = vi.fn()
const getOverview = vi.fn()
let confirmResult = true

vi.mock('../contexts/useAuth', () => ({ useAuth: () => ({ user: { id: 'me', is_super_admin: true } }) }))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => () => Promise.resolve(confirmResult) }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))
vi.mock('../api/adminApi', () => ({
  listUsers: (...a) => listUsers(...a),
  setUserRole: (...a) => setUserRole(...a),
  setUserDisabled: (...a) => setUserDisabled(...a),
  deleteUser: (...a) => deleteUser(...a),
  getOverview: (...a) => getOverview(...a),
  OVERVIEW_RANGES: [7, 30, 90],
}))

const base = { created_at: '2026-01-01T00:00:00Z', last_active_at: '2026-02-01T00:00:00Z', disabled_at: null }
const ME = {
  ...base,
  id: 'me',
  email: 'toi@x.com',
  role: 'super_admin',
  is_admin: true,
  is_super_admin: true,
  word_count: 1,
}
const SUE = {
  ...base,
  id: 'sue',
  email: 'sue@x.com',
  role: 'super_admin',
  is_admin: true,
  is_super_admin: true,
  word_count: 0,
}
const AN = {
  ...base,
  id: 'an',
  email: 'an@x.com',
  role: 'user',
  is_admin: false,
  is_super_admin: false,
  word_count: 12,
}
const BINH = {
  ...base,
  id: 'binh',
  email: 'binh@x.com',
  role: 'admin',
  is_admin: true,
  is_super_admin: false,
  word_count: 5,
}

const page = (items, next_cursor = null) => ({ data: { items, next_cursor }, error: null })
// Trang mở ở tab "Tổng quan"; các test dưới đây làm việc ở tab "Tài khoản".
async function renderUsers() {
  render(<AdminPanel />)
  await userEvent.setup().click(screen.getByRole('tab', { name: 'Tài khoản' }))
}
const rowOf = (email) => screen.getByText(email, { exact: false }).closest('li')

beforeEach(() => {
  vi.clearAllMocks()
  confirmResult = true
  listUsers.mockResolvedValue(page([ME, SUE, AN, BINH]))
  getOverview.mockReturnValue(new Promise(() => {})) // tab Tổng quan có test riêng (AdminOverview.test.jsx)
})

describe('AdminPanel', () => {
  it('liệt kê tài khoản kèm vai trò; KHÔNG có nút thao tác trên chính mình và trên super admin khác', async () => {
    await renderUsers()
    const an = (await screen.findByText('an@x.com')).closest('li')
    expect(within(an).getByText('Người dùng')).toBeInTheDocument()
    expect(within(an).getByText('12 từ')).toBeInTheDocument()
    expect(within(an).getByRole('button', { name: 'Bổ nhiệm admin' })).toBeInTheDocument()
    expect(within(rowOf('binh@x.com')).getByRole('button', { name: 'Gỡ admin' })).toBeInTheDocument()
    for (const email of ['toi@x.com', 'sue@x.com']) {
      expect(within(rowOf(email)).queryByRole('button')).not.toBeInTheDocument()
    }
  })

  it('bổ nhiệm admin: xác nhận rồi gọi setUserRole(id, "admin") và cập nhật dòng theo dữ liệu máy chủ', async () => {
    setUserRole.mockResolvedValue({ data: { ...AN, role: 'admin', is_admin: true }, error: null })
    const user = userEvent.setup()
    await renderUsers()
    const an = (await screen.findByText('an@x.com')).closest('li')
    await user.click(within(an).getByRole('button', { name: 'Bổ nhiệm admin' }))
    expect(setUserRole).toHaveBeenCalledWith('an', 'admin')
    expect(await within(rowOf('an@x.com')).findByRole('button', { name: 'Gỡ admin' })).toBeInTheDocument()
  })

  it('gỡ admin gọi setUserRole(id, "user"); huỷ ở hộp xác nhận thì không gọi gì', async () => {
    setUserRole.mockResolvedValue({ data: { ...BINH, role: 'user', is_admin: false }, error: null })
    const user = userEvent.setup()
    await renderUsers()
    await screen.findByText('binh@x.com')
    confirmResult = false
    await user.click(within(rowOf('binh@x.com')).getByRole('button', { name: 'Gỡ admin' }))
    expect(setUserRole).not.toHaveBeenCalled()
    confirmResult = true
    await user.click(within(rowOf('binh@x.com')).getByRole('button', { name: 'Gỡ admin' }))
    expect(setUserRole).toHaveBeenCalledWith('binh', 'user')
  })

  it('khoá rồi mở khoá tài khoản', async () => {
    setUserDisabled.mockResolvedValueOnce({ data: { ...AN, disabled_at: '2026-03-01T00:00:00Z' }, error: null })
    setUserDisabled.mockResolvedValueOnce({ data: AN, error: null })
    const user = userEvent.setup()
    await renderUsers()
    await screen.findByText('an@x.com')
    await user.click(within(rowOf('an@x.com')).getByRole('button', { name: 'Khoá' }))
    expect(setUserDisabled).toHaveBeenCalledWith('an', true)
    expect(await within(rowOf('an@x.com')).findByText('Đã khoá')).toBeInTheDocument()
    await user.click(within(rowOf('an@x.com')).getByRole('button', { name: 'Mở khoá' }))
    expect(setUserDisabled).toHaveBeenLastCalledWith('an', false)
  })

  it('xoá tài khoản: gọi deleteUser và bỏ dòng khỏi danh sách; máy chủ báo lỗi thì giữ nguyên dòng', async () => {
    deleteUser.mockResolvedValueOnce({ data: null, error: { message: 'Không xoá được.' } })
    deleteUser.mockResolvedValueOnce({ data: null, error: null })
    const user = userEvent.setup()
    await renderUsers()
    await screen.findByText('an@x.com')
    await user.click(within(rowOf('an@x.com')).getByRole('button', { name: 'Xoá' }))
    expect(screen.getByText('an@x.com')).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Không xoá được.', 'error')
    await user.click(within(rowOf('an@x.com')).getByRole('button', { name: 'Xoá' }))
    expect(deleteUser).toHaveBeenCalledWith('an')
    expect(screen.queryByText('an@x.com')).not.toBeInTheDocument()
  })

  it('"Tải thêm" nối trang kế tiếp bằng next_cursor', async () => {
    listUsers.mockReset()
    listUsers.mockResolvedValueOnce(page([AN], 'c1')).mockResolvedValueOnce(page([BINH]))
    const user = userEvent.setup()
    await renderUsers()
    await screen.findByText('an@x.com')
    await user.click(screen.getByRole('button', { name: 'Tải thêm' }))
    expect(listUsers).toHaveBeenLastCalledWith({ q: '', cursor: 'c1' })
    expect(await screen.findByText('binh@x.com')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tải thêm' })).not.toBeInTheDocument()
  })

  it('gõ vào ô tìm kiếm → tải lại danh sách theo email', async () => {
    const user = userEvent.setup()
    await renderUsers()
    await screen.findByText('an@x.com')
    listUsers.mockResolvedValue(page([BINH]))
    await user.type(screen.getByLabelText('Tìm theo email hoặc tên'), 'binh')
    await vi.waitFor(() => expect(listUsers).toHaveBeenLastCalledWith({ q: 'binh' }))
    await vi.waitFor(() => expect(screen.queryByText('an@x.com')).not.toBeInTheDocument())
  })

  it('mở ở tab Tổng quan và CHƯA tải danh sách tài khoản; sang tab Tài khoản mới tải', async () => {
    render(<AdminPanel />)
    expect(screen.getByRole('tab', { name: 'Tổng quan' })).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByRole('status', { name: 'Đang tải số liệu tổng quan' })).toBeInTheDocument()
    expect(listUsers).not.toHaveBeenCalled()
    await userEvent.setup().click(screen.getByRole('tab', { name: 'Tài khoản' }))
    expect(await screen.findByText('an@x.com')).toBeInTheDocument()
  })
})

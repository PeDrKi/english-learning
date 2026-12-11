import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AdminOverview from './AdminOverview'

const getOverview = vi.fn()
vi.mock('../api/adminApi', () => ({
  getOverview: (...a) => getOverview(...a),
  OVERVIEW_RANGES: [7, 30, 90],
}))

const day = (n, values = {}) => ({
  date: `2026-09-${String(n).padStart(2, '0')}`,
  new_users: 0,
  active_users: 0,
  reviews: 0,
  ...values,
})

const OVERVIEW = {
  generated_at: '2026-09-07T03:00:00.000Z',
  time_zone: 'Asia/Ho_Chi_Minh',
  totals: { users: 1200, admins: 3, disabled_users: 2, groups: 14, decks: 310, words: 45678, phrases: 90 },
  new_users: { last_7_days: 25, last_30_days: 80 },
  active_users: { today: 140, last_7_days: 300, last_30_days: 520 },
  reviews: { today: 2300, last_7_days: 15000 },
  daily: [
    day(1, { reviews: 10, active_users: 2 }),
    day(2),
    day(3, { reviews: 50, active_users: 5 }),
    day(4),
    day(5),
    day(6),
    day(7, { reviews: 20, active_users: 3 }),
  ],
}

const ok = (data) => ({ data, error: null })
const fail = (message) => ({ data: null, error: { message } })
// Ô số liệu: tìm theo nhãn rồi đọc giá trị trong cùng thẻ.
const stat = (label) => within(screen.getByText(label).closest('[data-slot="card"]'))

beforeEach(() => {
  vi.clearAllMocks()
  getOverview.mockResolvedValue(ok(OVERVIEW))
})

describe('AdminOverview', () => {
  it('đang tải: hiện khung xương có nhãn cho trình đọc màn hình', () => {
    getOverview.mockReturnValue(new Promise(() => {}))
    render(<AdminOverview />)
    expect(screen.getByRole('status', { name: 'Đang tải số liệu tổng quan' })).toBeInTheDocument()
  })

  it('hiện các ô số liệu chính, định dạng số kiểu Việt Nam', async () => {
    render(<AdminOverview />)
    expect(await screen.findByText('Tài khoản')).toBeInTheDocument()
    expect(getOverview).toHaveBeenCalledWith(30)
    expect(stat('Tài khoản').getByText('1.200')).toBeInTheDocument()
    expect(stat('Tài khoản').getByText('+25 trong 7 ngày')).toBeInTheDocument()
    expect(stat('Học hôm nay').getByText('140')).toBeInTheDocument()
    expect(stat('Lượt ôn hôm nay').getByText('2.300')).toBeInTheDocument()
    expect(stat('Từ vựng').getByText('45.678')).toBeInTheDocument()
    expect(stat('Từ vựng').getByText('310 chủ đề · 90 câu')).toBeInTheDocument()
  })

  it('phần Hệ thống: tỷ lệ tài khoản có học trong 7 ngày và các tổng phụ', async () => {
    render(<AdminOverview />)
    const system = within((await screen.findByRole('heading', { name: 'Hệ thống' })).closest('[data-slot="card"]'))
    expect(system.getByText('25% tài khoản')).toBeInTheDocument() // 300 / 1200
    expect(system.getByText('520 người')).toBeInTheDocument()
    expect(system.getByText('14')).toBeInTheDocument()
    expect(system.getByText('Tài khoản bị khoá').nextSibling).toHaveTextContent('2')
  })

  it('mỗi biểu đồ có câu tóm tắt cho trình đọc màn hình; biểu đồ không có dữ liệu thì nói rõ', async () => {
    render(<AdminOverview />)
    expect(
      await screen.findByText('Lượt ôn mỗi ngày trong 7 ngày qua: tổng 80, cao nhất 50 vào ngày 03/09.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Người học mỗi ngày trong 7 ngày qua: tổng 10, cao nhất 5 vào ngày 03/09.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Đăng ký mới: chưa có dữ liệu trong 7 ngày qua.')).toBeInTheDocument()
    expect(screen.getByText('Chưa có dữ liệu trong khoảng này.')).toBeInTheDocument()
  })

  it('đổi khoảng thời gian gọi lại máy chủ với số ngày mới và đánh dấu nút đang chọn', async () => {
    const user = userEvent.setup()
    render(<AdminOverview />)
    const range = within(await screen.findByRole('group', { name: 'Khoảng thời gian của biểu đồ' }))
    expect(range.getByRole('button', { name: '30 ngày' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(range.getByRole('button', { name: '90 ngày' }))
    expect(getOverview).toHaveBeenLastCalledWith(90)
    expect(range.getByRole('button', { name: '90 ngày' })).toHaveAttribute('aria-pressed', 'true')
    expect(range.getByRole('button', { name: '30 ngày' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('tải lần đầu lỗi: báo lỗi kèm nút Thử lại; thử lại thành công thì hiện số liệu', async () => {
    getOverview.mockResolvedValueOnce(fail('Máy chủ gặp lỗi'))
    const user = userEvent.setup()
    render(<AdminOverview />)
    expect(await screen.findByText('Không tải được số liệu tổng quan')).toBeInTheDocument()
    expect(screen.getByText('Máy chủ gặp lỗi')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Học hôm nay')).toBeInTheDocument()
  })

  it('làm mới lỗi: GIỮ số liệu đang có và báo lỗi, không xoá trắng màn hình', async () => {
    const user = userEvent.setup()
    render(<AdminOverview />)
    await screen.findByText('Học hôm nay')
    getOverview.mockResolvedValueOnce(fail('Mất kết nối'))
    await user.click(screen.getByRole('button', { name: 'Làm mới số liệu' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Không làm mới được: Mất kết nối')
    expect(stat('Tài khoản').getByText('1.200')).toBeInTheDocument()
  })

  it('kết quả của lần gọi cũ về muộn không đè lên khoảng thời gian vừa chọn', async () => {
    let resolveSlow
    getOverview.mockReturnValueOnce(new Promise((r) => (resolveSlow = r))) // lần đầu (30 ngày) treo
    const user = userEvent.setup()
    render(<AdminOverview />)
    // chưa có dữ liệu nên chưa có nút đổi khoảng — tự giải lần đầu rồi đổi sang 7 ngày
    resolveSlow(ok(OVERVIEW))
    const range = within(await screen.findByRole('group', { name: 'Khoảng thời gian của biểu đồ' }))
    let resolveOld
    getOverview.mockReturnValueOnce(new Promise((r) => (resolveOld = r))) // 90 ngày: về muộn
    getOverview.mockResolvedValueOnce(
      ok({ ...OVERVIEW, totals: { ...OVERVIEW.totals, users: 7 } }), // 7 ngày: về trước
    )
    await user.click(range.getByRole('button', { name: '90 ngày' }))
    await user.click(range.getByRole('button', { name: '7 ngày' }))
    expect(await stat('Tài khoản').findByText('7')).toBeInTheDocument()
    resolveOld(ok({ ...OVERVIEW, totals: { ...OVERVIEW.totals, users: 999 } }))
    await Promise.resolve()
    expect(stat('Tài khoản').queryByText('999')).not.toBeInTheDocument()
  })
})

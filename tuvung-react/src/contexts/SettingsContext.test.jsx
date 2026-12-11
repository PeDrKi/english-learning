import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsProvider } from './SettingsContext'
import { useSettings } from './useSettings'

// Kiểm cái mà cả test giao diện lẫn test backend đều KHÔNG kiểm được: nội dung THẬT của lời gọi
// `PUT /settings`.
//
// Đây là chỗ đã từng có lỗi im lặng: `upsertUserSettings` chỉ liệt kê 4 field cũ nên toàn bộ nhóm
// `reminder_*` bị bỏ rơi. Test giao diện vẫn xanh (nó chỉ xem `updateSettings` CÓ ĐƯỢC GỌI không),
// test backend vẫn xanh (nó gọi API trực tiếp), máy chủ vẫn trả 200 — mà `reminder_enabled` thì
// mãi mãi là false, nghĩa là tính năng nhắc học không bao giờ chạy. Nên test ở đây đi xuống tới
// tận lớp HTTP, bằng cách giả `apiClient` chứ không giả `settingsApi`.

const auth = { user: { id: 'u1' } }
const toast = vi.fn()
vi.mock('./useAuth', () => ({ useAuth: () => auth }))
vi.mock('./useToast', () => ({ useToast: () => toast }))
vi.mock('../api/apiClient', () => ({
  api: { get: vi.fn(), put: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))
import { api } from '../api/apiClient'

const SERVER_STATE = {
  new_cards_per_day: 20,
  session_size: 10,
  daily_goal: 20,
  reviews_per_day: 100,
  reminder_enabled: false,
  reminder_hour: 20,
  reminder_tz: 'Asia/Ho_Chi_Minh',
  // Lịch ôn thông minh (migration 030).
  personalization_enabled: true,
  ml_notice_seen_at: '2026-11-01T00:00:00.000Z',
}

function Harness({ patch }) {
  const { settings, updateSettings } = useSettings()
  return (
    <div>
      <button type="button" onClick={() => updateSettings(patch)}>
        luu
      </button>
      <span data-testid="hour">{String(settings.reminderHour)}</span>
      <span data-testid="on">{String(settings.reminderEnabled)}</span>
    </div>
  )
}

const renderIt = (patch) =>
  render(
    <SettingsProvider>
      <Harness patch={patch} />
    </SettingsProvider>,
  )

beforeEach(() => {
  vi.resetAllMocks()
  api.get.mockResolvedValue({ data: SERVER_STATE, error: null })
  api.put.mockResolvedValue({ data: SERVER_STATE, error: null })
})

describe('SettingsContext — lưu cài đặt nhắc học', () => {
  it('đọc được trạng thái nhắc học từ máy chủ', async () => {
    api.get.mockResolvedValue({ data: { ...SERVER_STATE, reminder_enabled: true, reminder_hour: 7 }, error: null })
    renderIt({})
    await waitFor(() => expect(screen.getByTestId('on')).toHaveTextContent('true'))
    expect(screen.getByTestId('hour')).toHaveTextContent('7')
  })

  it('bật nhắc học → PUT /settings thật sự chứa reminder_enabled và reminder_hour', async () => {
    const user = userEvent.setup()
    renderIt({ reminderEnabled: true, reminderHour: 7 })
    await waitFor(() => expect(api.get).toHaveBeenCalled())

    await user.click(screen.getByRole('button', { name: 'luu' }))
    await waitFor(() => expect(api.put).toHaveBeenCalled())

    const [url, body] = api.put.mock.calls[0]
    expect(url).toBe('/settings')
    expect(body.reminder_enabled).toBe(true)
    expect(body.reminder_hour).toBe(7)
  })

  it('tắt nhắc học → gửi reminder_enabled = false, KHÔNG để bị rơi mất thành "không gửi gì"', async () => {
    api.get.mockResolvedValue({ data: { ...SERVER_STATE, reminder_enabled: true }, error: null })
    const user = userEvent.setup()
    renderIt({ reminderEnabled: false })
    await waitFor(() => expect(screen.getByTestId('on')).toHaveTextContent('true'))

    await user.click(screen.getByRole('button', { name: 'luu' }))
    await waitFor(() => expect(api.put).toHaveBeenCalled())
    expect(api.put.mock.calls[0][1].reminder_enabled).toBe(false)
  })

  it('gửi kèm múi giờ của máy đang dùng — lời nhắc đi theo người học khi đổi múi giờ', async () => {
    const user = userEvent.setup()
    renderIt({ reminderEnabled: true })
    await waitFor(() => expect(api.get).toHaveBeenCalled())

    await user.click(screen.getByRole('button', { name: 'luu' }))
    await waitFor(() => expect(api.put).toHaveBeenCalled())
    const tz = api.put.mock.calls[0][1].reminder_tz
    expect(tz).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
  })

  // Lưới an toàn cho đúng loại lỗi đã xảy ra: thêm cài đặt mới vào app mà quên khai báo ở
  // settingsApi thì nó bị bỏ rơi lặng lẽ. Test này bắt ngay.
  it('mọi cài đặt mà app giữ đều được gửi lên máy chủ, không thiếu field nào', async () => {
    const user = userEvent.setup()
    renderIt({})
    await waitFor(() => expect(api.get).toHaveBeenCalled())

    await user.click(screen.getByRole('button', { name: 'luu' }))
    await waitFor(() => expect(api.put).toHaveBeenCalled())
    expect(Object.keys(api.put.mock.calls[0][1]).toSorted()).toEqual(Object.keys(SERVER_STATE).toSorted())
  })

  it('máy chủ từ chối → báo cho người dùng chứ không im lặng', async () => {
    api.put.mockResolvedValue({ data: null, error: { code: 'validation_error', message: 'sai' } })
    const user = userEvent.setup()
    renderIt({ reminderEnabled: true })
    await waitFor(() => expect(api.get).toHaveBeenCalled())

    await user.click(screen.getByRole('button', { name: 'luu' }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.any(String), 'error'))
  })
})

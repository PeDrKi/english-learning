import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ReminderPrompt from './ReminderPrompt'

const updateSettings = vi.fn()
const toast = vi.fn()
let settings = { reminderEnabled: false, reminderHour: 20 }
vi.mock('../contexts/useSettings', () => ({ useSettings: () => ({ settings, updateSettings }) }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

let push = { enabled: true, supported: true, permission: 'default', subscribed: false }
vi.mock('../api/pushApi', () => ({
  getPushPublicKey: vi.fn(async () => ({ data: { enabled: push.enabled, public_key: 'khoa' }, error: null })),
  subscribePush: vi.fn(async () => ({ data: { ok: true }, error: null })),
}))
vi.mock('../lib/push', () => ({
  pushSupported: () => push.supported,
  notificationPermission: () => push.permission,
  currentPushSubscription: vi.fn(async () => (push.subscribed ? { endpoint: 'e' } : null)),
  enablePush: vi.fn(async () => ({ endpoint: 'e', keys: {} })),
}))
import * as pushApi from '../api/pushApi'
import * as pushLib from '../lib/push'

const TITLE = 'Mai nhắc bạn ôn tiếp nhé?'

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  settings = { reminderEnabled: false, reminderHour: 20 }
  push = { enabled: true, supported: true, permission: 'default', subscribed: false }
})

// Lời mời không hiện: chờ hết các lần gọi bất đồng bộ rồi mới khẳng định "không có".
async function expectHidden() {
  await new Promise((r) => setTimeout(r, 20))
  expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
}

describe('ReminderPrompt — mời bật nhắc học ngoài hộp Cài đặt', () => {
  it('đủ điều kiện → hiện lời mời kèm giờ đang chọn', async () => {
    render(<ReminderPrompt />)
    expect(await screen.findByText(TITLE)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bật nhắc lúc 20:00' })).toBeInTheDocument()
  })

  it('bấm Bật → xin quyền, đăng ký, bật cờ tài khoản đúng giờ, rồi ẩn đi', async () => {
    const user = userEvent.setup()
    render(<ReminderPrompt />)
    await user.click(await screen.findByRole('button', { name: 'Bật nhắc lúc 20:00' }))
    expect(pushLib.enablePush).toHaveBeenCalledWith('khoa')
    expect(pushApi.subscribePush).toHaveBeenCalled()
    expect(updateSettings).toHaveBeenCalledWith({ reminderEnabled: true, reminderHour: 20 })
    expect(toast).toHaveBeenCalledWith('Đã bật nhắc lúc 20:00.', 'success')
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
  })

  it('bấm "Không, cảm ơn" → ẩn và không hỏi lại ở lần sau', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<ReminderPrompt />)
    await user.click(await screen.findByRole('button', { name: 'Không, cảm ơn' }))
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    unmount()
    render(<ReminderPrompt />)
    await expectHidden()
    expect(pushLib.enablePush).not.toHaveBeenCalled()
  })

  it('người dùng chặn quyền ở hộp xin quyền → báo, ẩn, lần sau không hỏi lại', async () => {
    pushLib.enablePush.mockResolvedValueOnce('denied')
    const user = userEvent.setup()
    const { unmount } = render(<ReminderPrompt />)
    await user.click(await screen.findByRole('button', { name: 'Bật nhắc lúc 20:00' }))
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('chặn'), 'error')
    expect(updateSettings).not.toHaveBeenCalled()
    unmount()
    render(<ReminderPrompt />)
    await expectHidden()
  })

  it('máy chủ lưu đăng ký lỗi → báo lỗi, GIỮ lời mời để bấm lại', async () => {
    pushApi.subscribePush.mockResolvedValueOnce({ data: null, error: { status: 500 } })
    const user = userEvent.setup()
    render(<ReminderPrompt />)
    await user.click(await screen.findByRole('button', { name: 'Bật nhắc lúc 20:00' }))
    expect(toast).toHaveBeenCalledWith(expect.any(String), 'error')
    expect(updateSettings).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Bật nhắc lúc 20:00' })).toBeEnabled())
  })

  it.each([
    ['máy chủ chưa cấu hình khoá', () => (push.enabled = false)],
    ['trình duyệt không hỗ trợ', () => (push.supported = false)],
    ['quyền thông báo đã bị chặn từ trước', () => (push.permission = 'denied')],
    [
      'đã bật trên chính máy này',
      () => {
        push.subscribed = true
        settings = { reminderEnabled: true, reminderHour: 20 }
      },
    ],
  ])('không hiện khi %s', async (_label, arrange) => {
    arrange()
    render(<ReminderPrompt />)
    await expectHidden()
  })

  it('tài khoản đã bật nhưng MÁY NÀY chưa đăng ký → vẫn mời bật cho máy này', async () => {
    settings = { reminderEnabled: true, reminderHour: 7 }
    render(<ReminderPrompt />)
    expect(await screen.findByRole('button', { name: 'Bật nhắc lúc 7:00' })).toBeInTheDocument()
  })
})

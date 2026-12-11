import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SettingsModal from './SettingsModal'

const updateSettings = vi.fn()
const toast = vi.fn()
let settingsMock = { settings: { newCardsPerDay: 20 }, updateSettings }

vi.mock('../contexts/useSettings', () => ({ useSettings: () => settingsMock }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

// Nhắc học: mặc định coi như máy chủ CHƯA bật (khoá VAPID trống) → phần nhắc học không hiện,
// các test cũ không bị ảnh hưởng. Test riêng bên dưới tự bật lên.
let pushState = { enabled: false, subscribed: false, permission: 'default' }
vi.mock('../api/pushApi', () => ({
  getPushPublicKey: vi.fn(async () => ({ data: { enabled: pushState.enabled, public_key: 'khoa-gia' }, error: null })),
  subscribePush: vi.fn(async () => ({ data: { ok: true }, error: null })),
  unsubscribePush: vi.fn(async () => ({ data: null, error: null })),
  sendTestPush: vi.fn(async () => ({ data: { sent: 1 }, error: null })),
}))
vi.mock('../lib/push', () => ({
  pushSupported: () => true,
  notificationPermission: () => pushState.permission,
  currentPushSubscription: vi.fn(async () => (pushState.subscribed ? { endpoint: 'https://push.test/abc' } : null)),
  enablePush: vi.fn(async () => ({ endpoint: 'https://push.test/abc', keys: { p256dh: 'k', auth: 'a' } })),
  disablePush: vi.fn(async () => 'https://push.test/abc'),
}))
import * as pushApi from '../api/pushApi'
import * as pushLib from '../lib/push'

describe('SettingsModal', () => {
  it('hiện đúng giá trị "từ mới mỗi ngày" hiện tại', () => {
    settingsMock = { settings: { newCardsPerDay: 15 }, updateSettings }
    render(<SettingsModal onClose={() => {}} />)
    expect(screen.getByLabelText('Từ mới mỗi ngày')).toHaveValue(15)
  })

  it('bấm Lưu gọi updateSettings với giá trị đã gõ, rồi đóng modal', async () => {
    settingsMock = { settings: { newCardsPerDay: 20 }, updateSettings }
    updateSettings.mockClear()
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<SettingsModal onClose={onClose} />)
    const input = screen.getByLabelText('Từ mới mỗi ngày')
    await user.clear(input)
    await user.type(input, '35')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(updateSettings).toHaveBeenCalledWith(expect.objectContaining({ newCardsPerDay: 35 }))
    expect(onClose).toHaveBeenCalled()
  })

  it('chọn số phút điền sẵn từ mới / thẻ ôn / mục tiêu; hiện ước tính số phút mỗi ngày theo số từ mới', async () => {
    settingsMock = { settings: { newCardsPerDay: 20 }, updateSettings }
    updateSettings.mockClear()
    const user = userEvent.setup()
    render(<SettingsModal onClose={() => {}} />)
    // 20 từ mới/ngày (mặc định cũ) ≈ 47 phút mỗi ngày khi đã vào nhịp.
    expect(screen.getByText(/mỗi ngày cần khoảng 47 phút/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '15 phút' }))
    expect(screen.getByLabelText('Từ mới mỗi ngày')).toHaveValue(6)
    expect(screen.getByText(/mỗi ngày cần khoảng 14 phút/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(updateSettings).toHaveBeenCalledWith(
      expect.objectContaining({ newCardsPerDay: 6, reviewsPerDay: 90, dailyGoal: 90 }),
    )
  })

  it('kẹp giá trị về trong khoảng [0, 200] — nhập số âm/quá lớn/không hợp lệ', async () => {
    settingsMock = { settings: { newCardsPerDay: 20 }, updateSettings }
    const user = userEvent.setup()

    updateSettings.mockClear()
    const { rerender } = render(<SettingsModal onClose={() => {}} />)
    let input = screen.getByLabelText('Từ mới mỗi ngày')
    await user.clear(input)
    await user.type(input, '999')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(updateSettings).toHaveBeenCalledWith(expect.objectContaining({ newCardsPerDay: 200 }))

    updateSettings.mockClear()
    rerender(<SettingsModal onClose={() => {}} />)
    input = screen.getByLabelText('Từ mới mỗi ngày')
    await user.clear(input)
    await user.click(screen.getByRole('button', { name: 'Lưu' })) // rỗng → NaN → chốt về 0
    expect(updateSettings).toHaveBeenCalledWith(expect.objectContaining({ newCardsPerDay: 0 }))
  })

  it('số thập phân được làm tròn (BE chỉ nhận số nguyên)', async () => {
    settingsMock = { settings: { newCardsPerDay: 20 }, updateSettings }
    updateSettings.mockClear()
    const user = userEvent.setup()
    render(<SettingsModal onClose={() => {}} />)
    const input = screen.getByLabelText('Từ mới mỗi ngày')
    await user.clear(input)
    await user.type(input, '7.6')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(updateSettings).toHaveBeenCalledWith(expect.objectContaining({ newCardsPerDay: 8 }))
  })

  it('lưu đủ 4 cài đặt: cỡ phiên, mục tiêu ngày, từ mới/ngày, thẻ ôn lại/ngày (kẹp về khoảng BE cho phép)', async () => {
    settingsMock = {
      settings: { newCardsPerDay: 20, sessionSize: 10, dailyGoal: 20, reviewsPerDay: 100 },
      updateSettings,
    }
    updateSettings.mockClear()
    const user = userEvent.setup()
    render(<SettingsModal onClose={() => {}} />)
    await user.selectOptions(screen.getByLabelText('Số thẻ mỗi phiên'), '5')
    const goal = screen.getByLabelText('Mục tiêu mỗi ngày (lượt ôn)')
    await user.clear(goal)
    await user.type(goal, '0') // dưới mức tối thiểu → kẹp về 1
    const cap = screen.getByLabelText('Thẻ ôn lại tối đa mỗi ngày')
    await user.clear(cap)
    await user.type(cap, '60')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(updateSettings).toHaveBeenCalledWith({
      newCardsPerDay: 20,
      sessionSize: 5,
      dailyGoal: 1,
      reviewsPerDay: 60,
      reminderHour: 20,
    })
  })

  it('cài đặt cũ chỉ có newCardsPerDay → các ô còn lại hiện giá trị mặc định', () => {
    settingsMock = { settings: { newCardsPerDay: 15 }, updateSettings }
    render(<SettingsModal onClose={() => {}} />)
    expect(screen.getByLabelText('Số thẻ mỗi phiên')).toHaveValue('10')
    expect(screen.getByLabelText('Mục tiêu mỗi ngày (lượt ôn)')).toHaveValue(20)
    expect(screen.getByLabelText('Thẻ ôn lại tối đa mỗi ngày')).toHaveValue(100)
  })

  it('bấm Huỷ chỉ đóng modal, không lưu gì cả', async () => {
    settingsMock = { settings: { newCardsPerDay: 20 }, updateSettings }
    updateSettings.mockClear()
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<SettingsModal onClose={onClose} />)
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(updateSettings).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('bấm ra ngoài modal (lớp phủ) sẽ đóng, bấm bên trong hộp thoại thì không', async () => {
    settingsMock = { settings: { newCardsPerDay: 20 }, updateSettings }
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<SettingsModal onClose={onClose} />)
    await user.click(screen.getByRole('dialog', { name: 'Cài đặt học' }))
    expect(onClose).not.toHaveBeenCalled()
    // Hộp thoại của Radix render qua portal vào document.body, không nằm trong `container`.
    await user.click(document.querySelector('[data-slot="dialog-overlay"]'))
    expect(onClose).toHaveBeenCalled()
  })

  it('phím Escape đóng modal', async () => {
    settingsMock = { settings: { newCardsPerDay: 20 }, updateSettings }
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<SettingsModal onClose={onClose} />)
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })
})

describe('SettingsModal — nhắc học', () => {
  it('máy chủ chưa bật nhắc học → không hiện phần đó', async () => {
    pushState = { enabled: false, subscribed: false, permission: 'default' }
    settingsMock = { settings: {}, updateSettings }
    render(<SettingsModal onClose={() => {}} />)
    await waitFor(() => expect(pushApi.getPushPublicKey).toHaveBeenCalled())
    expect(screen.queryByText('Nhắc học hằng ngày')).not.toBeInTheDocument()
  })

  it('bật nhắc: xin quyền, gửi đăng ký lên máy chủ, lưu giờ đã chọn', async () => {
    pushState = { enabled: true, subscribed: false, permission: 'default' }
    settingsMock = { settings: {}, updateSettings }
    updateSettings.mockClear()
    const user = userEvent.setup()
    render(<SettingsModal onClose={() => {}} />)

    const button = await screen.findByRole('button', { name: 'Bật trên máy này' })
    await user.selectOptions(screen.getByLabelText('Nhắc học hằng ngày'), '7')
    await user.click(button)

    await waitFor(() => expect(pushApi.subscribePush).toHaveBeenCalled())
    expect(pushLib.enablePush).toHaveBeenCalledWith('khoa-gia')
    expect(updateSettings).toHaveBeenCalledWith({ reminderEnabled: true, reminderHour: 7 })
    expect(pushApi.subscribePush).toHaveBeenCalledWith({
      endpoint: 'https://push.test/abc',
      keys: { p256dh: 'k', auth: 'a' },
    })
  })

  // Nhắc học bật/tắt theo TÀI KHOẢN, còn đăng ký thì theo từng máy. Tắt ở điện thoại là tắt cho
  // cả tài khoản — máy tính không được tiếp tục hiện "đang bật" trong khi chẳng còn lời nhắc nào
  // được gửi đi.
  it('máy này còn đăng ký nhưng tài khoản đã tắt nhắc (tắt từ máy khác) → hiện là ĐANG TẮT', async () => {
    pushState = { enabled: true, subscribed: true, permission: 'granted' }
    settingsMock = { settings: { reminderEnabled: false }, updateSettings }
    render(<SettingsModal onClose={() => {}} />)

    expect(await screen.findByRole('button', { name: 'Bật trên máy này' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Gửi thử' })).not.toBeInTheDocument()
  })

  it('người dùng từ chối quyền → báo rõ, không gửi gì lên máy chủ', async () => {
    pushState = { enabled: true, subscribed: false, permission: 'default' }
    settingsMock = { settings: {}, updateSettings }
    pushApi.subscribePush.mockClear()
    toast.mockClear()
    pushLib.enablePush.mockResolvedValueOnce('denied')
    const user = userEvent.setup()
    render(<SettingsModal onClose={() => {}} />)

    await user.click(await screen.findByRole('button', { name: 'Bật trên máy này' }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringContaining('chặn thông báo'), 'error'))
    expect(pushApi.subscribePush).not.toHaveBeenCalled()
  })

  it('đang bật: tắt đi thì huỷ đăng ký ở cả trình duyệt lẫn máy chủ', async () => {
    pushState = { enabled: true, subscribed: true, permission: 'granted' }
    settingsMock = { settings: { reminderEnabled: true }, updateSettings }
    updateSettings.mockClear()
    const user = userEvent.setup()
    render(<SettingsModal onClose={() => {}} />)

    await user.click(await screen.findByRole('button', { name: 'Tắt trên máy này' }))
    await waitFor(() => expect(pushApi.unsubscribePush).toHaveBeenCalledWith('https://push.test/abc'))
    expect(pushLib.disablePush).toHaveBeenCalled()
    expect(updateSettings).toHaveBeenCalledWith({ reminderEnabled: false })
  })

  // Trên máy tính đây là tình huống rất hay gặp: người dùng đã bấm "Chặn" trước đó (có thể từ lâu).
  // Khi đó `requestPermission()` trả 'denied' NGAY, không hiện hộp thoại nào — nên nếu nút vẫn
  // bấm được thì nó trông y như hỏng.
  it('trình duyệt đã chặn thông báo → nút không bấm được và chỉ rõ cách mở lại', async () => {
    pushState = { enabled: true, subscribed: false, permission: 'denied' }
    settingsMock = { settings: {}, updateSettings }
    render(<SettingsModal onClose={() => {}} />)

    expect(await screen.findByRole('button', { name: 'Bật trên máy này' })).toBeDisabled()
    expect(screen.getByText(/thanh địa chỉ/)).toBeInTheDocument()
  })

  it('chưa bật thì không có nút "Gửi thử" — gửi thử lúc đó chắc chắn không tới', async () => {
    pushState = { enabled: true, subscribed: false, permission: 'default' }
    settingsMock = { settings: {}, updateSettings }
    render(<SettingsModal onClose={() => {}} />)

    await screen.findByRole('button', { name: 'Bật trên máy này' })
    expect(screen.queryByRole('button', { name: 'Gửi thử' })).not.toBeInTheDocument()
  })

  it('đang bật: bấm "Gửi thử" gọi máy chủ và báo đã gửi', async () => {
    pushState = { enabled: true, subscribed: true, permission: 'granted' }
    settingsMock = { settings: { reminderEnabled: true }, updateSettings }
    toast.mockClear()
    const user = userEvent.setup()
    render(<SettingsModal onClose={() => {}} />)

    await user.click(await screen.findByRole('button', { name: 'Gửi thử' }))
    await waitFor(() => expect(pushApi.sendTestPush).toHaveBeenCalled())
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('Đã gửi'), 'success')
  })

  it('gửi thử lỗi → báo lỗi, gợi ý tắt rồi bật lại', async () => {
    pushState = { enabled: true, subscribed: true, permission: 'granted' }
    settingsMock = { settings: { reminderEnabled: true }, updateSettings }
    toast.mockClear()
    pushApi.sendTestPush.mockResolvedValueOnce({ data: null, error: { code: 'no_active_subscription' } })
    const user = userEvent.setup()
    render(<SettingsModal onClose={() => {}} />)

    await user.click(await screen.findByRole('button', { name: 'Gửi thử' }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringContaining('Không gửi được'), 'error'))
  })
})

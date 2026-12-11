import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SmartScheduleNotice from './SmartScheduleNotice'
import SmartScheduleProgress from './SmartScheduleProgress'
import SmartScheduleSettings from './SmartScheduleSettings'
import SmartSchedulePage from './SmartSchedulePage'

const api = vi.hoisted(() => ({ getReviewSummary: vi.fn(), exportReviewLog: vi.fn() }))
vi.mock('../api/reviewLogApi', () => api)
const downloadFile = vi.hoisted(() => vi.fn())
vi.mock('../lib/importExport', () => ({ downloadFile }))

const updateSettings = vi.fn()
let settingsCtx
vi.mock('../contexts/useSettings', () => ({ useSettings: () => settingsCtx }))
const toast = vi.fn()
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

const ctx = (settings = {}, loaded = true) => ({
  settings: { personalizationEnabled: true, mlNoticeSeenAt: null, ...settings },
  updateSettings,
  loaded,
})

beforeEach(() => {
  vi.clearAllMocks()
  settingsCtx = ctx()
  api.getReviewSummary.mockResolvedValue({ data: { study_reviews: 250, threshold: 1000 }, error: null })
})

describe('SmartScheduleNotice', () => {
  it('chưa xem → hiện; "Đã hiểu" lưu thời điểm đã xem và đóng', async () => {
    const user = userEvent.setup()
    render(<SmartScheduleNotice />)
    expect(screen.getByRole('dialog', { name: /Lịch ôn thông minh/ })).toBeInTheDocument()
    expect(screen.getByText(/lịch ôn riêng cho từng người chưa được bật/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Đã hiểu' }))
    expect(updateSettings).toHaveBeenCalledWith({ mlNoticeSeenAt: expect.any(String) })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('"Tìm hiểu thêm" cũng tính là đã xem và mở trang giới thiệu', async () => {
    const onLearnMore = vi.fn()
    const user = userEvent.setup()
    render(<SmartScheduleNotice onLearnMore={onLearnMore} />)
    await user.click(screen.getByRole('button', { name: 'Tìm hiểu thêm' }))
    expect(updateSettings).toHaveBeenCalledWith({ mlNoticeSeenAt: expect.any(String) })
    expect(onLearnMore).toHaveBeenCalled()
  })

  it('đã xem rồi, hoặc chưa tải xong cài đặt → không hiện', () => {
    settingsCtx = ctx({ mlNoticeSeenAt: '2026-11-01T00:00:00Z' })
    const { unmount } = render(<SmartScheduleNotice />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    unmount()
    settingsCtx = ctx({}, false)
    render(<SmartScheduleNotice />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('SmartScheduleProgress', () => {
  it('đếm lượt tới ngưỡng, nói rõ là đang thu thập (không nói lịch riêng đã chạy)', async () => {
    render(<SmartScheduleProgress />)
    expect(await screen.findByText('Đã ôn 250/1000 lượt để mở lịch ôn riêng')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    expect(screen.getByText(/Đang thu thập dữ liệu/)).toBeInTheDocument()
  })

  it('đủ ngưỡng: báo dữ liệu đã sẵn sàng, tính năng bật ở bản sau; đang tắt thì nói đang tắt', async () => {
    api.getReviewSummary.mockResolvedValue({ data: { study_reviews: 1200, threshold: 1000 }, error: null })
    const { unmount } = render(<SmartScheduleProgress />)
    expect(await screen.findByText(/sẽ được bật trong một bản cập nhật sau/)).toBeInTheDocument()
    unmount()
    settingsCtx = ctx({ personalizationEnabled: false })
    render(<SmartScheduleProgress />)
    expect(await screen.findByText(/đang tắt lịch ôn thông minh/)).toBeInTheDocument()
  })
})

describe('SmartScheduleSettings', () => {
  it('bật/tắt lưu ngay', async () => {
    const user = userEvent.setup()
    render(<SmartScheduleSettings />)
    const box = screen.getByRole('checkbox', { name: /Dùng lịch sử ôn của tôi/ })
    expect(box).toBeChecked()
    await user.click(box)
    expect(updateSettings).toHaveBeenCalledWith({ personalizationEnabled: false })
  })

  it('tải lịch sử ôn của chính mình dạng CSV / JSON', async () => {
    const reviews = [{ reviewed_at: '2026-11-01T00:00:00Z', source: 'study', quality: 2, word: 'apple' }]
    api.exportReviewLog.mockResolvedValue({ data: { exported_at: 'x', reviews }, error: null })
    const user = userEvent.setup()
    render(<SmartScheduleSettings />)
    await user.click(screen.getByRole('button', { name: 'CSV (Excel)' }))
    await waitFor(() => expect(downloadFile).toHaveBeenCalled())
    const [name, content, mime] = downloadFile.mock.calls[0]
    expect(name).toMatch(/^lich-su-on-.*\.csv$/)
    expect(content.startsWith('﻿reviewed_at,')).toBe(true)
    expect(content).toContain('apple')
    expect(mime).toMatch(/text\/csv/)
    await user.click(screen.getByRole('button', { name: 'JSON' }))
    await waitFor(() => expect(downloadFile).toHaveBeenCalledTimes(2))
    expect(downloadFile.mock.calls[1][0]).toMatch(/\.json$/)
  })

  it('chưa có lượt ôn nào → báo, không tải file rỗng', async () => {
    api.exportReviewLog.mockResolvedValue({ data: { reviews: [] }, error: null })
    const user = userEvent.setup()
    render(<SmartScheduleSettings />)
    await user.click(screen.getByRole('button', { name: 'JSON' }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Bạn chưa có lượt ôn nào.', 'info'))
    expect(downloadFile).not.toHaveBeenCalled()
  })
})

describe('SmartSchedulePage', () => {
  it('có mục Có gì mới, trạng thái trung thực, dữ liệu thu thập và quyền tắt', async () => {
    render(<SmartSchedulePage />)
    expect(screen.getByRole('heading', { name: 'Có gì mới' })).toBeInTheDocument()
    expect(screen.getByText(/Lịch ôn riêng cho từng người CHƯA được bật/)).toBeInTheDocument()
    expect(screen.getByText(/Thời gian trả lời mỗi thẻ/)).toBeInTheDocument()
    expect(screen.getByText(/không kèm email, tên/)).toBeInTheDocument()
    expect(await screen.findByText('Đã ôn 250/1000 lượt để mở lịch ôn riêng')).toBeInTheDocument()
  })
})

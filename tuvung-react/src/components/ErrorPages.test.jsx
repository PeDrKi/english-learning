import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ForbiddenPage, LoadErrorPage, NotFoundPage } from './ErrorPages'
import { loadErrorKind } from '../lib/apiErrors'

afterEach(() => window.history.replaceState(null, '', '/'))

describe('NotFoundPage (404)', () => {
  it('hiện địa chỉ đã gõ; gõ nhầm nhẹ thì nút chính là "Mở trang <gần đúng>"', async () => {
    window.history.replaceState(null, '', '/quizz')
    const onSelectTab = vi.fn()
    render(<NotFoundPage onSelectTab={onSelectTab} />)
    expect(screen.getByRole('heading', { name: 'Không tìm thấy trang này' })).toBeInTheDocument()
    expect(screen.getByText('/quizz')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Mở trang Quiz' }))
    expect(onSelectTab).toHaveBeenCalledWith('quiz')
  })

  it('không giống trang nào → nút chính "Về trang Học", phụ "Xem danh sách từ"', async () => {
    window.history.replaceState(null, '', '/hoan-toan-la')
    const onSelectTab = vi.fn()
    render(<NotFoundPage onSelectTab={onSelectTab} />)
    expect(screen.queryByRole('button', { name: /Mở trang/ })).not.toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Về trang Học' }))
    await user.click(screen.getByRole('button', { name: 'Xem danh sách từ' }))
    expect(onSelectTab.mock.calls).toEqual([['study'], ['list']])
  })
})

describe('ForbiddenPage (403)', () => {
  it('báo trang chỉ dành cho quản trị viên, có nút về trang Học', async () => {
    const onSelectTab = vi.fn()
    render(<ForbiddenPage onSelectTab={onSelectTab} />)
    expect(screen.getByRole('heading', { name: 'Trang này chỉ dành cho quản trị viên' })).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Về trang Học' }))
    expect(onSelectTab).toHaveBeenCalledWith('study')
  })
})

describe('LoadErrorPage (lỗi tải lúc mở app)', () => {
  it.each([
    [{ code: 'network_error', status: 0 }, 'offline', 'Chưa kết nối được máy chủ'],
    [{ code: 'rate_limited', status: 429 }, 'rateLimited', 'Bạn thao tác hơi nhanh'],
    [{ code: 'internal_error', status: 500 }, 'server', 'Máy chủ đang gặp sự cố'],
    [{ code: 'bad_gateway', status: 503 }, 'server', 'Máy chủ đang gặp sự cố'],
    [{ code: 'x', status: 400, message: 'Lỗi lạ.' }, 'unknown', 'Không tải được dữ liệu'],
  ])('%o → loại %s, tiêu đề đúng', (error, kind, title) => {
    expect(loadErrorKind(error)).toBe(kind)
    render(<LoadErrorPage error={error} onRetry={vi.fn()} onSignOut={vi.fn()} />)
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    if (error.status >= 500) expect(screen.getByText(String(error.status))).toBeInTheDocument()
  })

  it('nút Thử lại gọi onRetry; nút Đăng xuất gọi onSignOut', async () => {
    const onRetry = vi.fn(() => Promise.resolve())
    const onSignOut = vi.fn()
    render(<LoadErrorPage error={{ code: 'internal_error', status: 500 }} onRetry={onRetry} onSignOut={onSignOut} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))
    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(onSignOut).toHaveBeenCalledTimes(1)
  })

  it('mất mạng: có mạng trở lại thì TỰ tải lại; lỗi máy chủ thì không', () => {
    const onRetry = vi.fn()
    const { unmount } = render(
      <LoadErrorPage error={{ code: 'network_error', status: 0 }} onRetry={onRetry} onSignOut={vi.fn()} />,
    )
    act(() => window.dispatchEvent(new Event('online')))
    expect(onRetry).toHaveBeenCalledTimes(1)
    unmount()

    const onRetry2 = vi.fn()
    render(<LoadErrorPage error={{ code: 'internal_error', status: 500 }} onRetry={onRetry2} onSignOut={vi.fn()} />)
    act(() => window.dispatchEvent(new Event('online')))
    expect(onRetry2).not.toHaveBeenCalled()
  })
})

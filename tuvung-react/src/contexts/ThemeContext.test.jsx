import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from './ThemeContext'
import ThemeToggleButton from '../components/ThemeToggleButton'

const STORAGE_KEY = 'tuvung-theme'

// jsdom không tự cài window.matchMedia — tự mock tối thiểu, đủ cho ThemeContext dùng: đọc
// .matches theo tuỳ chọn `systemLight` truyền vào, và cho addEventListener/removeEventListener
// gọi được (không cần thật sự bắn sự kiện trong các test này).
function mockMatchMedia(systemLight) {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: query === '(prefers-color-scheme: light)' ? systemLight : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

function Harness() {
  return (
    <ThemeProvider>
      <ThemeToggleButton />
    </ThemeProvider>
  )
}

describe('ThemeContext', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })
  afterEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('chưa từng chọn gì (localStorage rỗng) thì theo đúng màu hệ thống — hệ thống sáng → data-theme="light"', () => {
    mockMatchMedia(true)
    render(<Harness />)
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('chưa từng chọn gì, hệ thống tối → data-theme="dark"', () => {
    mockMatchMedia(false)
    render(<Harness />)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('đã lưu lựa chọn trước đó ("light") thì dùng luôn, bỏ qua màu hệ thống hiện tại', () => {
    mockMatchMedia(false) // hệ thống đang tối, nhưng đã lưu light từ trước
    localStorage.setItem(STORAGE_KEY, 'light')
    render(<Harness />)
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('bấm nút chuyển theme sẽ xoay vòng Theo hệ thống → Sáng → Tối → Theo hệ thống, lưu lại localStorage', async () => {
    mockMatchMedia(false) // hệ thống tối, nên bắt đầu ở "Theo hệ thống" thì data-theme="dark"
    const user = userEvent.setup()
    render(<Harness />)
    const btn = screen.getByRole('button')

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull() // "Theo hệ thống" không ghi gì vào localStorage

    await user.click(btn) // -> Sáng
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('light')

    await user.click(btn) // -> Tối
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('dark')

    await user.click(btn) // -> Theo hệ thống
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark') // hệ thống đang tối
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})

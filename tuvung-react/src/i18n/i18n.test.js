import { afterEach, describe, expect, it, vi } from 'vitest'
import i18n, { currentLocale, detectLanguage, setLanguage } from './index'
import { apiErrorMessage } from '../lib/apiErrors'
import { formatDate, formatNumber } from '../lib/format'

const withBrowserLanguages = (languages) => vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('detectLanguage', () => {
  it('đã chọn trước đó → dùng lựa chọn đã lưu, bất kể trình duyệt', () => {
    withBrowserLanguages(['en-US'])
    localStorage.setItem('tuvung-lang', 'vi')
    expect(detectLanguage()).toBe('vi')
  })

  it('chưa chọn: theo thứ tự ưu tiên của trình duyệt', () => {
    withBrowserLanguages(['fr-FR', 'en-US', 'vi'])
    expect(detectLanguage()).toBe('en')
    withBrowserLanguages(['vi-VN', 'en'])
    expect(detectLanguage()).toBe('vi')
  })

  it('trình duyệt không có ngôn ngữ nào được hỗ trợ, hoặc giá trị lưu bị hỏng → tiếng Việt', () => {
    withBrowserLanguages(['ja-JP'])
    expect(detectLanguage()).toBe('vi')
    localStorage.setItem('tuvung-lang', 'xx')
    expect(detectLanguage()).toBe('vi')
  })
})

describe('setLanguage', () => {
  // setLanguage nạp bản dịch (chunk riêng) trước khi đổi → trả về promise, phải chờ.
  it('đổi ngôn ngữ, nhớ lựa chọn, đổi locale định dạng; mã lạ thì bỏ qua', async () => {
    await setLanguage('en')
    expect(i18n.language).toBe('en')
    expect(localStorage.getItem('tuvung-lang')).toBe('en')
    expect(currentLocale()).toBe('en-GB')
    await setLanguage('xx')
    expect(i18n.language).toBe('en')
  })
})

describe('định dạng theo ngôn ngữ', () => {
  it('ngày và số đổi theo ngôn ngữ đang dùng', async () => {
    const date = new Date(2026, 6, 4)
    expect(formatDate(date)).toBe('04/07/2026')
    expect(formatNumber(48210)).toBe('48.210')
    await i18n.changeLanguage('en')
    expect(formatDate(date)).toBe('4 Jul 2026')
    expect(formatNumber(48210)).toBe('48,210')
    expect(formatDate(null)).toBe('—')
  })
})

describe('apiErrorMessage', () => {
  const error = { code: 'invalid_credentials', message: 'Sai email hoặc mật khẩu.', status: 401 }

  it('tiếng Việt: hiện thẳng message của backend', () => {
    expect(apiErrorMessage(error)).toBe('Sai email hoặc mật khẩu.')
  })

  it('tiếng Anh: dịch theo code; code lạ → câu chung theo mã HTTP, không lộ tiếng Việt', async () => {
    await i18n.changeLanguage('en')
    expect(apiErrorMessage(error)).toBe('Incorrect email or password.')
    expect(apiErrorMessage({ code: 'la_lam', message: 'Câu tiếng Việt', status: 403 })).toBe(
      "You don't have permission to do that.",
    )
    expect(apiErrorMessage({ code: 'la_lam', message: 'Câu tiếng Việt', status: 500 })).toBe(
      'The server ran into a problem. Try again in a few minutes.',
    )
    expect(apiErrorMessage({ code: 'la_lam', message: 'Câu tiếng Việt', status: 418 })).toBe(
      'Something went wrong. Please try again.',
    )
  })

  it('lỗi mạng luôn theo ngôn ngữ giao diện; không có lỗi → chuỗi rỗng', async () => {
    expect(apiErrorMessage({ code: 'network_error', message: 'x', status: 0 })).toMatch(/Không kết nối được/)
    await i18n.changeLanguage('en')
    expect(apiErrorMessage({ code: 'network_error', message: 'x', status: 0 })).toMatch(/Can't reach the server/)
    expect(apiErrorMessage(null)).toBe('')
  })
})

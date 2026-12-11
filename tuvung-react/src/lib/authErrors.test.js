import { describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { translateAuthError } from './authErrors'

describe('translateAuthError', () => {
  it('không có message → thông báo chung chung', () => {
    expect(translateAuthError(null)).toBe('Có lỗi xảy ra, thử lại nhé.')
    expect(translateAuthError('')).toBe('Có lỗi xảy ra, thử lại nhé.')
    expect(translateAuthError('   ')).toBe('Có lỗi xảy ra, thử lại nhé.')
  })

  it('thông báo tiếng Việt từ BE / apiClient được giữ nguyên', () => {
    expect(translateAuthError('Sai email hoặc mật khẩu.')).toBe('Sai email hoặc mật khẩu.')
    expect(translateAuthError('Không kết nối được máy chủ — kiểm tra mạng và thử lại.')).toBe(
      'Không kết nối được máy chủ — kiểm tra mạng và thử lại.',
    )
  })

  it('nhận đối tượng lỗi: tiếng Việt hiện message của BE, tiếng Anh dịch theo code', async () => {
    const error = Object.assign(new Error('Sai email hoặc mật khẩu.'), { code: 'invalid_credentials', status: 401 })
    expect(translateAuthError(error)).toBe('Sai email hoặc mật khẩu.')
    expect(translateAuthError(new Error(''))).toBe('Có lỗi xảy ra, thử lại nhé.')
    await i18n.changeLanguage('en')
    expect(translateAuthError(error)).toBe('Incorrect email or password.')
    // Mã chưa có bản dịch → câu chung theo mã HTTP, không lộ tiếng Việt giữa giao diện tiếng Anh.
    expect(translateAuthError(Object.assign(new Error('Lỗi lạ'), { code: 'la_lam', status: 500 }))).toBe(
      'The server ran into a problem. Try again in a few minutes.',
    )
    expect(translateAuthError(null)).toBe('Something went wrong. Please try again.')
  })

  it('lỗi do frontend tạo (có i18nKey) → dịch theo khoá ở ngôn ngữ đang dùng', async () => {
    const error = Object.assign(new Error('x'), { i18nKey: 'auth:reset.invalidLink' })
    expect(translateAuthError(error)).toBe('Link đặt lại mật khẩu không hợp lệ — hãy yêu cầu link mới.')
    await i18n.changeLanguage('en')
    expect(translateAuthError(error)).toBe('This password reset link is invalid — please request a new one.')
  })
})

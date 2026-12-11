import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AuthScreen from './AuthScreen'

const signIn = vi.fn()
const signUp = vi.fn()
const requestPasswordReset = vi.fn()
const resendVerification = vi.fn()

let sessionEndReason = null
let verifyLinkError = null
vi.mock('../contexts/useAuth', () => ({
  useAuth: () => ({
    signIn,
    signUp,
    requestPasswordReset,
    resendVerification,
    sessionEndReason,
    verifyLinkError,
    clearVerifyLinkError: vi.fn(),
  }),
}))
vi.mock('../contexts/useTheme', () => ({
  useTheme: () => ({ mode: 'system', effectiveTheme: 'dark', setMode: vi.fn() }),
}))
import i18n from '../i18n'

describe('AuthScreen', () => {
  it('mặc định ở tab Đăng nhập, gõ email/mật khẩu rồi bấm Đăng nhập gọi signIn', async () => {
    signIn.mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<AuthScreen />)
    expect(screen.getByRole('tab', { name: 'Đăng nhập' })).toHaveAttribute('aria-selected', 'true')
    await user.type(screen.getByLabelText('Email'), 'a@b.com')
    await user.type(screen.getByLabelText('Mật khẩu'), '123456')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(signIn).toHaveBeenCalledWith('a@b.com', '123456')
  })

  it('chuyển sang tab Đăng ký rồi submit gọi signUp (thành công → đăng nhập luôn, không báo gì thêm)', async () => {
    signUp.mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<AuthScreen />)
    await user.click(screen.getByRole('tab', { name: 'Đăng ký' }))
    expect(screen.getByRole('tab', { name: 'Đăng ký' })).toHaveAttribute('aria-selected', 'true')
    await user.type(screen.getByLabelText('Email'), 'a@b.com')
    await user.type(screen.getByLabelText('Mật khẩu'), '123456')
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
    expect(signUp).toHaveBeenCalledWith('a@b.com', '123456', '')
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  it('tab Đăng ký có ô tên hiển thị (không bắt buộc), gửi kèm khi đăng ký; tab Đăng nhập không có', async () => {
    signUp.mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<AuthScreen />)
    expect(screen.queryByLabelText(/Tên hiển thị/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Đăng ký' }))
    const name = screen.getByLabelText('Tên hiển thị (không bắt buộc)')
    expect(name).not.toBeRequired()
    expect(name).toHaveAttribute('maxLength', '40')
    await user.type(name, 'Lan')
    await user.type(screen.getByLabelText('Email'), 'a@b.com')
    await user.type(screen.getByLabelText('Mật khẩu'), '12345678')
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
    expect(signUp).toHaveBeenCalledWith('a@b.com', '12345678', 'Lan')
  })

  it('phím mũi tên trái/phải trên tablist chuyển tab và focus đúng nút', async () => {
    const user = userEvent.setup()
    render(<AuthScreen />)
    screen.getByRole('tab', { name: 'Đăng nhập' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Đăng ký' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Đăng ký' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Đăng nhập' })).toHaveAttribute('aria-selected', 'true')
  })

  it('bấm "Quên mật khẩu?" chuyển sang màn quên mật khẩu (ẩn tablist + ô mật khẩu)', async () => {
    const user = userEvent.setup()
    render(<AuthScreen />)
    await user.click(screen.getByRole('button', { name: 'Quên mật khẩu?' }))
    expect(screen.getByText('Đặt lại mật khẩu')).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Mật khẩu')).not.toBeInTheDocument()
  })

  it('submit ở màn quên mật khẩu gọi requestPasswordReset(email) và báo thành công', async () => {
    requestPasswordReset.mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<AuthScreen />)
    await user.click(screen.getByRole('button', { name: 'Quên mật khẩu?' }))
    await user.type(screen.getByLabelText('Email'), 'a@b.com')
    await user.click(screen.getByRole('button', { name: 'Gửi liên kết đặt lại' }))
    expect(requestPasswordReset).toHaveBeenCalledWith('a@b.com')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Nếu email này đã đăng ký, bạn sẽ nhận được link đặt lại mật khẩu',
    )
  })

  it('"← Quay lại đăng nhập" ở màn quên mật khẩu trở về tab Đăng nhập', async () => {
    const user = userEvent.setup()
    render(<AuthScreen />)
    await user.click(screen.getByRole('button', { name: 'Quên mật khẩu?' }))
    await user.click(screen.getByRole('button', { name: '← Quay lại đăng nhập' }))
    expect(screen.getByRole('tab', { name: 'Đăng nhập' })).toBeInTheDocument()
  })

  it('đăng nhập sai → hiện nguyên thông báo tiếng Việt từ BE', async () => {
    signIn.mockRejectedValue(Object.assign(new Error('Sai email hoặc mật khẩu.'), { code: 'invalid_credentials' }))
    const user = userEvent.setup()
    render(<AuthScreen />)
    await user.type(screen.getByLabelText('Email'), 'a@b.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'wrongpass')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sai email hoặc mật khẩu.')
  })

  it('bấm icon hiện/ẩn mật khẩu đổi type của ô input', async () => {
    const user = userEvent.setup()
    render(<AuthScreen />)
    const input = screen.getByLabelText('Mật khẩu')
    expect(input).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }))
    expect(input).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }))
    expect(input).toHaveAttribute('type', 'password')
  })

  it('đang xử lý (busy): nút submit bị disabled, có aria-busy', async () => {
    let resolveSignIn
    signIn.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSignIn = resolve
        }),
    )
    const user = userEvent.setup()
    render(<AuthScreen />)
    await user.type(screen.getByLabelText('Email'), 'a@b.com')
    await user.type(screen.getByLabelText('Mật khẩu'), '123456')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    const btn = screen.getByRole('button', { name: /Đăng nhập — đang xử lý/ })
    expect(btn).toBeDisabled()
    expect(btn).toHaveAttribute('aria-busy', 'true')
    resolveSignIn(undefined)
  })

  it('bấm nút đổi ngôn ngữ → tiêu đề, tab, nút chuyển sang tiếng Anh (và lưu lựa chọn)', async () => {
    const user = userEvent.setup()
    render(<AuthScreen />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Học từ vựngtiếng Anh')
    await user.click(screen.getByRole('button', { name: /Đổi ngôn ngữ/ }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Learn Englishvocabulary')
    expect(screen.getByRole('tab', { name: 'Sign up' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(localStorage.getItem('tuvung-lang')).toBe('en')
    // Bấm lần nữa → quay về tiếng Việt.
    await user.click(screen.getByRole('button', { name: /Change language/ }))
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument()
  })

  it('hiển thị tiếng Anh khi đổi ngôn ngữ: lỗi từ BE dịch theo code, gợi ý mật khẩu có số nhiều', async () => {
    await i18n.changeLanguage('en')
    signIn.mockRejectedValue(Object.assign(new Error('Sai email hoặc mật khẩu.'), { code: 'invalid_credentials' }))
    const user = userEvent.setup()
    render(<AuthScreen />)
    await user.type(screen.getByLabelText('Email'), 'a@b.com')
    await user.type(screen.getByLabelText('Password'), 'wrongpass')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.')
    await user.click(screen.getByRole('tab', { name: 'Sign up' }))
    expect(screen.getByText(/^At least \d+ characters\.$/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create account' })).toBeInTheDocument()
  })

  it.each([
    ['expired', 'Phiên đăng nhập đã hết hạn'],
    ['disabled', 'Tài khoản này đã bị khoá'],
  ])('bị máy chủ đăng xuất giữa chừng (%s) → màn đăng nhập nói rõ lý do', (reason, text) => {
    sessionEndReason = reason
    render(<AuthScreen />)
    expect(screen.getByRole('status')).toHaveTextContent(text)
    sessionEndReason = null
  })

  it('tự mở app khi chưa đăng nhập → không có thông báo hết phiên', () => {
    render(<AuthScreen />)
    expect(screen.queryByText(/Phiên đăng nhập đã hết hạn/)).not.toBeInTheDocument()
  })

  it('đăng ký cần xác nhận email → màn "Xác nhận email" có email, nút gửi lại chờ 60 giây', async () => {
    signUp.mockResolvedValue({ verificationRequired: true, email: 'lan@b.com' })
    const user = userEvent.setup()
    render(<AuthScreen />)
    await user.click(screen.getByRole('tab', { name: 'Đăng ký' }))
    await user.type(screen.getByLabelText('Email'), 'Lan@b.com')
    await user.type(screen.getByLabelText('Mật khẩu'), '12345678')
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
    expect(await screen.findByRole('heading', { name: 'Xác nhận email' })).toBeInTheDocument()
    expect(screen.getByText('lan@b.com')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Gửi lại sau 60 giây/ })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: '← Quay lại đăng nhập' }))
    expect(screen.getByRole('tab', { name: 'Đăng nhập' })).toHaveAttribute('aria-selected', 'true')
  })

  it('đăng nhập khi chưa xác nhận email → màn xác nhận, gửi lại được ngay', async () => {
    signIn.mockRejectedValue(Object.assign(new Error('chưa xác nhận'), { code: 'email_not_verified', status: 403 }))
    resendVerification.mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<AuthScreen />)
    await user.type(screen.getByLabelText('Email'), 'an@b.com')
    await user.type(screen.getByLabelText('Mật khẩu'), '12345678')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByText(/chưa được xác nhận/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Gửi lại email xác nhận' }))
    expect(resendVerification).toHaveBeenCalledWith('an@b.com')
    expect(await screen.findByText('Đã gửi lại. Kiểm tra hộp thư nhé.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Gửi lại sau/ })).toBeDisabled()
  })

  it('mở link xác nhận hỏng → màn đăng nhập hiện thông báo lỗi', () => {
    verifyLinkError = Object.assign(new Error('Link xác nhận không hợp lệ'), {
      code: 'invalid_verify_token',
      status: 400,
    })
    render(<AuthScreen />)
    expect(screen.getByText('Link xác nhận không hợp lệ')).toBeInTheDocument()
    verifyLinkError = null
  })
})

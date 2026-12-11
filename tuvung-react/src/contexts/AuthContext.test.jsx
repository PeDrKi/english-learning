import { StrictMode } from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../api/apiClient'
import { AuthProvider } from './AuthContext'
import { useAuth } from './useAuth'

vi.mock('../api/authApi', () => ({
  restoreSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signUpWithPassword: vi.fn(),
  signOut: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPasswordWithToken: vi.fn(),
  verifyEmail: vi.fn(),
  resendVerification: vi.fn(),
}))
import * as authApi from '../api/authApi'

function Harness() {
  const { user, loading, recoveryMode, updatePassword, finishRecovery, signIn, signUp, verifyLinkError } = useAuth()
  return (
    <div>
      <div data-testid="verify-error">{verifyLinkError?.code ?? ''}</div>
      <button onClick={() => signUp('a@b.com', 'matkhau123').then((r) => (document.title = JSON.stringify(r ?? null)))}>
        signup
      </button>
      <div data-testid="state">{loading ? 'loading' : user ? `user:${user.email}` : 'guest'}</div>
      <div data-testid="recovery">{String(recoveryMode)}</div>
      <button onClick={() => updatePassword('matkhaumoi').catch(() => {})}>reset</button>
      <button onClick={finishRecovery}>finish</button>
      <button onClick={() => signIn('a@b.com', 'sai').catch((e) => (document.title = `${e.code}|${e.message}`))}>
        login
      </button>
    </div>
  )
}

const user = { id: 'u1', email: 'an@example.com', is_super_admin: false }

beforeEach(() => {
  vi.clearAllMocks()
  setSession(null)
  window.history.replaceState(null, '', '/')
})
afterEach(() => setSession(null))

describe('AuthContext', () => {
  it('mở app: khôi phục phiên từ cookie refresh', async () => {
    authApi.restoreSession.mockImplementation(async () => {
      setSession({ access_token: 't', user })
      return { data: {}, error: null }
    })
    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>,
    )
    expect(screen.getByTestId('state')).toHaveTextContent('loading')
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('user:an@example.com'))
    expect(screen.getByTestId('recovery')).toHaveTextContent('false')
  })

  it('không còn phiên → hiện trạng thái khách', async () => {
    authApi.restoreSession.mockResolvedValue({ data: null, error: { code: 'invalid_refresh_token' } })
    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('guest'))
  })

  it('hết phiên giữa chừng (apiClient xoá phiên) → tự về trạng thái khách', async () => {
    authApi.restoreSession.mockImplementation(async () => {
      setSession({ access_token: 't', user })
      return { data: {}, error: null }
    })
    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('user:'))
    act(() => setSession(null))
    expect(screen.getByTestId('state')).toHaveTextContent('guest')
  })

  it('mở từ link email #reset_token=...: vào chế độ đặt lại mật khẩu, xoá token khỏi URL', async () => {
    window.history.replaceState(null, '', '/#reset_token=abc_DEF-123')
    const u = userEvent.setup()
    authApi.resetPasswordWithToken.mockImplementation(async () => {
      setSession({ access_token: 't', user })
      return { data: {}, error: null }
    })
    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('guest'))
    expect(screen.getByTestId('recovery')).toHaveTextContent('true')
    expect(window.location.hash).toBe('')
    expect(authApi.restoreSession).not.toHaveBeenCalled()

    await u.click(screen.getByText('reset'))
    expect(authApi.resetPasswordWithToken).toHaveBeenCalledWith('abc_DEF-123', 'matkhaumoi')
    expect(screen.getByTestId('state')).toHaveTextContent('user:an@example.com')

    await u.click(screen.getByText('finish'))
    expect(screen.getByTestId('recovery')).toHaveTextContent('false')
  })

  it('dán link đặt lại mật khẩu vào tab đang mở app (chỉ đổi phần #) → vẫn vào chế độ đặt lại', async () => {
    authApi.restoreSession.mockResolvedValue({ data: null, error: {} })
    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('guest'))
    expect(screen.getByTestId('recovery')).toHaveTextContent('false')

    act(() => {
      window.history.replaceState(null, '', '/#reset_token=tok-moi')
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(screen.getByTestId('recovery')).toHaveTextContent('true')
    expect(window.location.hash).toBe('')
  })

  it('StrictMode (npm run dev chạy effect 2 lần): mở từ link đặt lại mật khẩu KHÔNG gọi khôi phục phiên', async () => {
    window.history.replaceState(null, '', '/#reset_token=tok-strict')
    render(
      <StrictMode>
        <AuthProvider>
          <Harness />
        </AuthProvider>
      </StrictMode>,
    )
    await waitFor(() => expect(screen.getByTestId('recovery')).toHaveTextContent('true'))
    expect(window.location.hash).toBe('')
    expect(authApi.restoreSession).not.toHaveBeenCalled()
  })

  it('lỗi đăng nhập → ném Error có code + message tiếng Việt từ BE', async () => {
    authApi.restoreSession.mockResolvedValue({ data: null, error: {} })
    authApi.signInWithPassword.mockResolvedValue({
      data: null,
      error: { code: 'invalid_credentials', message: 'Sai email hoặc mật khẩu.' },
    })
    const u = userEvent.setup()
    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>,
    )
    await u.click(screen.getByText('login'))
    await waitFor(() => expect(document.title).toBe('invalid_credentials|Sai email hoặc mật khẩu.'))
  })

  it('mở từ link #verify_token=...: xác nhận email 1 lần (kể cả StrictMode), đăng nhập luôn, xoá token khỏi URL', async () => {
    window.history.replaceState(null, '', '/#verify_token=vt_123')
    authApi.verifyEmail.mockImplementation(async () => {
      setSession({ access_token: 't', user })
      return { data: {}, error: null }
    })
    render(
      <StrictMode>
        <AuthProvider>
          <Harness />
        </AuthProvider>
      </StrictMode>,
    )
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('user:an@example.com'))
    expect(authApi.verifyEmail).toHaveBeenCalledTimes(1)
    expect(authApi.verifyEmail).toHaveBeenCalledWith('vt_123')
    expect(authApi.restoreSession).not.toHaveBeenCalled()
    expect(window.location.hash).toBe('')
  })

  it('link xác nhận hỏng → báo lỗi cho màn đăng nhập và vẫn thử khôi phục phiên', async () => {
    window.history.replaceState(null, '', '/#verify_token=cu')
    authApi.verifyEmail.mockResolvedValue({ data: null, error: { code: 'invalid_verify_token', message: 'x' } })
    authApi.restoreSession.mockResolvedValue({ data: null, error: {} })
    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('guest'))
    expect(screen.getByTestId('verify-error')).toHaveTextContent('invalid_verify_token')
    expect(authApi.restoreSession).toHaveBeenCalled()
  })

  it('đăng ký khi máy chủ bắt xác nhận email → trả { verificationRequired, email }, chưa đăng nhập', async () => {
    authApi.restoreSession.mockResolvedValue({ data: null, error: {} })
    authApi.signUpWithPassword.mockResolvedValue({
      data: { verification_required: true, email: 'a@b.com' },
      error: null,
    })
    const u = userEvent.setup()
    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('guest'))
    await u.click(screen.getByText('signup'))
    await waitFor(() => expect(document.title).toBe('{"verificationRequired":true,"email":"a@b.com"}'))
    expect(screen.getByTestId('state')).toHaveTextContent('guest')
  })
})

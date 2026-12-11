import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as authApi from '../api/authApi'
import { onSessionChange } from '../api/apiClient'
import i18n from '../i18n'
import { offlineClear } from '../lib/offlineStore'
import { AuthContext } from './useAuth'
import { useToast } from './useToast'

// Link đặt lại mật khẩu trong email có dạng `APP_URL/#reset_token=...` (token nằm sau dấu #
// nên không bị gửi lên server host FE / lưu vào log). Chỉ ĐỌC ở đây — việc xoá token khỏi
// thanh địa chỉ làm trong useEffect, vì hàm khởi tạo state có thể bị React gọi 2 lần.
function readResetTokenFromUrl() {
  const match = window.location.hash.match(/reset_token=([\w-]+)/)
  return match ? match[1] : null
}

// Link xác nhận email khi đăng ký: `APP_URL/#verify_token=...` (cùng lý do để sau dấu #).
function readVerifyTokenFromUrl() {
  const match = window.location.hash.match(/verify_token=([\w-]+)/)
  return match ? match[1] : null
}

function clearTokenFromUrl() {
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
}

// Lỗi từ BE → Error có `code` (VD: invalid_credentials) + `status` và message tiếng Việt. Nơi hiển
// thị đưa cả đối tượng qua translateAuthError/apiErrorMessage để ra đúng ngôn ngữ giao diện.
function toError(error) {
  return Object.assign(new Error(error.message), { code: error.code, status: error.status })
}

export function AuthProvider({ children }) {
  const toast = useToast() // có thể null (VD trong test không bọc ToastProvider)
  const [user, setUser] = useState(null)
  // Lỗi khi mở link xác nhận email (link sai/hết hạn/đã dùng) — màn đăng nhập hiện thông báo.
  const [verifyLinkError, setVerifyLinkError] = useState(null)
  // Lý do phiên vừa bị máy chủ kết thúc ('expired' | 'disabled' | null) — màn đăng nhập hiện thông báo.
  const [sessionEndReason, setSessionEndReason] = useState(null)
  const [resetToken, setResetToken] = useState(readResetTokenFromUrl)
  // Vào từ link đặt lại mật khẩu thì không cần chờ khôi phục phiên.
  const [loading, setLoading] = useState(() => readResetTokenFromUrl() === null)
  // Nhớ lại "có vào từ link đặt lại mật khẩu không" từ lần render đầu. Ở `npm run dev`,
  // StrictMode chạy effect 2 lần: lần 1 đã xoá token khỏi URL, nếu lần 2 đọc lại URL sẽ tưởng
  // không có token và gọi khôi phục phiên thừa.
  const openedFromResetLink = useRef(readResetTokenFromUrl() !== null)
  // Tương tự cho link xác nhận email; `verifyStarted` chặn StrictMode gửi token 2 lần (lần 2
  // chắc chắn báo "link đã dùng").
  const verifyTokenAtStart = useRef(readVerifyTokenFromUrl())
  const verifyStarted = useRef(false)
  const toastRef = useRef(toast)
  useEffect(() => {
    toastRef.current = toast
  }, [toast])

  useEffect(() => {
    const unsubscribe = onSessionChange((nextUser, endReason) => {
      setUser(nextUser)
      if (nextUser) {
        setSessionEndReason(null)
        setVerifyLinkError(null)
      } else if (endReason) setSessionEndReason(endReason)
    })
    // Bấm link xác nhận email → BE kích hoạt tài khoản và trả phiên (đăng nhập luôn). Link hỏng
    // thì vẫn khôi phục phiên như thường (có thể đang đăng nhập sẵn) và màn đăng nhập báo lỗi.
    async function confirmEmailLink(token) {
      setVerifyLinkError(null)
      const { error } = await authApi.verifyEmail(token)
      if (!error) {
        toastRef.current?.(i18n.t('auth:verify.done'), 'success')
        return
      }
      setVerifyLinkError(toError(error))
      await authApi.restoreSession()
    }

    if (openedFromResetLink.current) {
      // Vào từ link đặt lại mật khẩu: xoá token khỏi URL (không lưu vào lịch sử trình duyệt,
      // không lộ khi chụp màn hình/chia sẻ link) và bỏ qua bước khôi phục phiên.
      clearTokenFromUrl()
    } else if (verifyTokenAtStart.current) {
      if (!verifyStarted.current) {
        verifyStarted.current = true
        clearTokenFromUrl()
        confirmEmailLink(verifyTokenAtStart.current).finally(() => setLoading(false))
      }
    } else {
      // Khôi phục phiên từ cookie refresh (nếu còn hạn) — thay cho supabase.auth.getSession().
      authApi.restoreSession().finally(() => setLoading(false))
    }

    // Dán link vào CHÍNH tab đang mở app: chỉ phần #... đổi, trang không tải lại → phải nghe
    // sự kiện hashchange, nếu không app sẽ không nhận ra token.
    function handleHashChange() {
      const verifyToken = readVerifyTokenFromUrl()
      if (verifyToken) {
        clearTokenFromUrl()
        setLoading(true)
        confirmEmailLink(verifyToken).finally(() => setLoading(false))
        return
      }
      const token = readResetTokenFromUrl()
      if (!token) return
      clearTokenFromUrl()
      setResetToken(token)
      setLoading(false)
    }
    window.addEventListener('hashchange', handleHashChange)

    return () => {
      unsubscribe()
      window.removeEventListener('hashchange', handleHashChange)
    }
  }, [])

  const signIn = useCallback(async (email, password) => {
    const { error } = await authApi.signInWithPassword(email, password)
    if (error) throw toError(error)
  }, [])

  // Máy chủ tắt xác nhận email: đăng ký xong là đăng nhập luôn (trả về undefined). Bật: trả về
  // { verificationRequired: true, email } — người dùng cần bấm link trong email.
  const signUp = useCallback(async (email, password, displayName) => {
    const { data, error } = await authApi.signUpWithPassword(email, password, displayName)
    if (error) throw toError(error)
    if (data?.verification_required) return { verificationRequired: true, email: data.email }
  }, [])

  const resendVerification = useCallback(async (email) => {
    const { error } = await authApi.resendVerification(email)
    if (error) throw toError(error)
  }, [])

  const clearVerifyLinkError = useCallback(() => setVerifyLinkError(null), [])

  const signOut = useCallback(async () => {
    setResetToken(null)
    setSessionEndReason(null)
    // Tự đăng xuất thì lần đăng nhập sau bắt đầu ở trang Học. (Hết phiên giữa chừng thì GIỮ
    // nguyên địa chỉ: đăng nhập lại xong quay về đúng trang đang dùng.)
    window.history.replaceState(null, '', '/')
    // Chủ động đăng xuất → xoá bản sao dữ liệu lưu trên máy (không để lại trên máy dùng chung).
    await offlineClear()
    await authApi.signOut()
  }, [])

  const requestPasswordReset = useCallback(async (email) => {
    const { error } = await authApi.requestPasswordReset(email)
    if (error) throw toError(error)
  }, [])

  // Chỉ dùng ở màn đặt lại mật khẩu (recoveryMode). Thành công → BE trả phiên mới, người
  // dùng đang đăng nhập; gọi finishRecovery() để rời màn này và vào app.
  const updatePassword = useCallback(
    async (newPassword) => {
      if (!resetToken) {
        // i18nKey: nơi hiển thị dịch lại theo ngôn ngữ đang dùng (xem lib/authErrors.js).
        throw Object.assign(new Error(i18n.t('auth:reset.invalidLink')), { i18nKey: 'auth:reset.invalidLink' })
      }
      const { error } = await authApi.resetPasswordWithToken(resetToken, newPassword)
      if (error) throw toError(error)
    },
    [resetToken],
  )

  const finishRecovery = useCallback(() => setResetToken(null), [])

  // Đổi mật khẩu khi đang đăng nhập (màn Tài khoản) — khác updatePassword ở trên (dùng token email).
  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const { error } = await authApi.changePassword(currentPassword, newPassword)
    if (error) throw toError(error)
  }, [])

  const updateDisplayName = useCallback(async (displayName) => {
    const { error } = await authApi.updateProfile(displayName)
    if (error) throw toError(error)
  }, [])

  // Thành công → phiên bị xoá, app tự quay về màn đăng nhập.
  const deleteAccount = useCallback(async (password) => {
    const { error } = await authApi.deleteAccount(password)
    if (error) throw toError(error)
    await offlineClear()
  }, [])

  const recoveryMode = resetToken !== null

  const value = useMemo(
    () => ({
      user,
      loading,
      recoveryMode,
      sessionEndReason,
      verifyLinkError,
      clearVerifyLinkError,
      signIn,
      signUp,
      resendVerification,
      signOut,
      requestPasswordReset,
      updatePassword,
      finishRecovery,
      changePassword,
      updateDisplayName,
      deleteAccount,
    }),
    [
      user,
      loading,
      recoveryMode,
      sessionEndReason,
      verifyLinkError,
      clearVerifyLinkError,
      signIn,
      signUp,
      resendVerification,
      signOut,
      requestPasswordReset,
      updatePassword,
      finishRecovery,
      changePassword,
      updateDisplayName,
      deleteAccount,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

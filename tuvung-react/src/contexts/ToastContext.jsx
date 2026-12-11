import { useCallback } from 'react'
import { toast as sonnerToast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { getCurrentUser } from '../api/apiClient'
import { ToastContext } from './useToast'

/**
 * Thông báo nhanh. API giữ nguyên `toast(message, type)` với type ∈ info | success | error để các
 * màn không phải biết bên dưới dùng thư viện gì — hiện là Sonner (bản shadcn/ui).
 *
 * `id` cố định: thông báo mới THAY thông báo đang hiện thay vì xếp chồng — trên điện thoại một
 * chồng 3–4 thông báo che mất phần đầu màn hình đang học.
 */
const TOAST_ID = 'app-toast'
const DURATION_MS = 2600

export function ToastProvider({ children }) {
  const toast = useCallback((msg, type = 'info') => {
    // Thao tác vừa thất bại VÌ phiên đã hết (đã bị đưa về màn đăng nhập, ở đó có thông báo lý do) →
    // không chồng thêm "Lỗi lưu: …" khó hiểu lên màn đăng nhập. Màn đăng nhập tự báo lỗi tại chỗ.
    if (type === 'error' && !getCurrentUser()) return
    const show = type === 'success' ? sonnerToast.success : type === 'error' ? sonnerToast.error : sonnerToast.info
    show(msg, { id: TOAST_ID, duration: type === 'error' ? DURATION_MS * 2 : DURATION_MS })
  }, [])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <Toaster />
    </ToastContext.Provider>
  )
}

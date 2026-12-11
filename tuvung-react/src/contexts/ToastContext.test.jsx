import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ToastProvider } from './ToastContext'
import { useToast } from './useToast'

const sonner = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }))
vi.mock('sonner', () => ({ toast: sonner }))
vi.mock('@/components/ui/sonner', () => ({ Toaster: () => null }))
let currentUser = { id: 'u1' }
vi.mock('../api/apiClient', () => ({ getCurrentUser: () => currentUser }))

function Fire({ type }) {
  const toast = useToast()
  return <button onClick={() => toast('Lỗi lưu: x', type)}>bắn</button>
}

describe('ToastProvider', () => {
  it('đang đăng nhập → hiện thông báo lỗi bình thường', async () => {
    currentUser = { id: 'u1' }
    render(
      <ToastProvider>
        <Fire type="error" />
      </ToastProvider>,
    )
    await userEvent.setup().click(screen.getByRole('button'))
    expect(sonner.error).toHaveBeenCalledTimes(1)
  })

  it('phiên vừa hết (không còn người dùng) → bỏ thông báo lỗi, vẫn cho thông báo thành công', async () => {
    currentUser = null
    sonner.error.mockClear()
    const { unmount } = render(
      <ToastProvider>
        <Fire type="error" />
      </ToastProvider>,
    )
    await userEvent.setup().click(screen.getByRole('button'))
    expect(sonner.error).not.toHaveBeenCalled()
    unmount()
    render(
      <ToastProvider>
        <Fire type="success" />
      </ToastProvider>,
    )
    await userEvent.setup().click(screen.getByRole('button'))
    expect(sonner.success).toHaveBeenCalledTimes(1)
  })
})

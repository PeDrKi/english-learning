import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import OfflineBanner from './OfflineBanner'

const refreshAll = vi.fn().mockResolvedValue()
let dataMock = {}
vi.mock('../contexts/useData', () => ({ useData: () => dataMock }))
import i18n from '../i18n'

describe('OfflineBanner', () => {
  it('có mạng và không còn gì chờ đồng bộ → không hiện gì', () => {
    dataMock = { offline: false, pendingSyncCount: 0, refreshAll }
    const { container } = render(<OfflineBanner />)
    expect(container).toBeEmptyDOMElement()
  })

  it('ngoại tuyến: hiện số kết quả chờ đồng bộ và nút thử kết nối lại', async () => {
    dataMock = { offline: true, pendingSyncCount: 3, refreshAll }
    const user = userEvent.setup()
    render(<OfflineBanner />)
    expect(screen.getByRole('status')).toHaveTextContent('Ngoại tuyến · 3 kết quả học chờ đồng bộ')
    await user.click(screen.getByRole('button', { name: 'Thử kết nối lại' }))
    expect(refreshAll).toHaveBeenCalledTimes(1)
  })

  it('đã có mạng nhưng còn đang gửi → báo đang đồng bộ, không có nút thử lại', () => {
    dataMock = { offline: false, pendingSyncCount: 2, refreshAll }
    render(<OfflineBanner />)
    expect(screen.getByRole('status')).toHaveTextContent('Đang đồng bộ 2 kết quả học…')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('ngoại tuyến, không có gì chờ gửi → báo đang dùng dữ liệu lưu trên máy', () => {
    dataMock = { offline: true, pendingSyncCount: 0, refreshAll }
    render(<OfflineBanner />)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Ngoại tuyến · đang dùng dữ liệu lưu trên máy — vẫn học tiếp được; thêm, sửa, xoá cần có mạng.',
    )
    expect(screen.getByText('Ngoại tuyến').tagName).toBe('STRONG')
  })

  it('hiển thị tiếng Anh khi đổi ngôn ngữ (có số nhiều)', async () => {
    await i18n.changeLanguage('en')
    dataMock = { offline: true, pendingSyncCount: 1, refreshAll }
    const { rerender } = render(<OfflineBanner />)
    expect(screen.getByRole('status')).toHaveTextContent('Offline · 1 review waiting to sync')
    expect(screen.getByRole('button', { name: 'Try reconnecting' })).toHaveTextContent('Try again')
    dataMock = { offline: false, pendingSyncCount: 2, refreshAll }
    rerender(<OfflineBanner />)
    expect(screen.getByRole('status')).toHaveTextContent('Syncing 2 reviews…')
  })
})

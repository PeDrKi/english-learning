import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Rail from './Rail'

const signOut = vi.fn()
let authUser
let dataMock = { dueCount: 0 }
let confirmResult = true

vi.mock('../contexts/useAuth', () => ({ useAuth: () => ({ signOut, user: authUser }) }))
vi.mock('../contexts/useData', () => ({ useData: () => dataMock }))
vi.mock('../hooks/useDueToday', () => ({ useDueToday: () => dataMock.dueCount }))
vi.mock('../hooks/useCommunityUnread', () => ({ useCommunityUnread: () => 0 }))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => () => Promise.resolve(confirmResult) }))
vi.mock('../contexts/useTheme', () => ({
  useTheme: () => ({ mode: 'system', effectiveTheme: 'dark', setMode: vi.fn() }),
}))
import i18n from '../i18n'

describe('Rail', () => {
  it('đánh dấu đúng tab đang chọn bằng aria-current', () => {
    dataMock = { dueCount: 0 }
    render(<Rail activeTab="quiz" onSelectTab={() => {}} />)
    expect(screen.getByRole('button', { name: 'Quiz' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Học' })).not.toHaveAttribute('aria-current')
  })

  it('bấm vào 1 tab gọi onSelectTab với đúng id', async () => {
    dataMock = { dueCount: 0 }
    const onSelectTab = vi.fn()
    const user = userEvent.setup()
    render(<Rail activeTab="study" onSelectTab={onSelectTab} />)
    await user.click(screen.getByRole('button', { name: 'Chủ đề' }))
    expect(onSelectTab).toHaveBeenCalledWith('decks')
  })

  it('hiện huy hiệu số lượt cần ôn ở tab Học khi dueCount > 0, không hiện khi = 0', () => {
    dataMock = { dueCount: 3 }
    const { rerender } = render(<Rail activeTab="study" onSelectTab={() => {}} />)
    expect(screen.getByLabelText('3 lượt ôn cần làm')).toBeInTheDocument()

    dataMock = { dueCount: 0 }
    rerender(<Rail activeTab="study" onSelectTab={() => {}} />)
    expect(screen.queryByLabelText(/lượt ôn cần làm/)).not.toBeInTheDocument()
  })

  it('huy hiệu hiện "99+" khi vượt quá 99 lượt', () => {
    dataMock = { dueCount: 150 }
    render(<Rail activeTab="study" onSelectTab={() => {}} />)
    expect(screen.getByLabelText('150 lượt ôn cần làm')).toHaveTextContent('99+')
  })

  it('bấm Đăng xuất → xác nhận đồng ý → gọi signOut', async () => {
    dataMock = { dueCount: 0 }
    confirmResult = true
    const user = userEvent.setup()
    render(<Rail activeTab="study" onSelectTab={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))
    expect(signOut).toHaveBeenCalled()
  })

  it('bấm Đăng xuất → huỷ xác nhận → KHÔNG gọi signOut', async () => {
    dataMock = { dueCount: 0 }
    confirmResult = false
    signOut.mockClear()
    const user = userEvent.setup()
    render(<Rail activeTab="study" onSelectTab={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))
    expect(signOut).not.toHaveBeenCalled()
  })

  it('tab "Quản trị" chỉ hiện với super admin — admin và người dùng thường không thấy', () => {
    dataMock = { dueCount: 0 }
    for (const user of [undefined, { role: 'user' }, { role: 'admin', is_admin: true }]) {
      authUser = user
      const { unmount } = render(<Rail activeTab="study" onSelectTab={() => {}} />)
      expect(screen.queryByRole('button', { name: 'Quản trị' })).not.toBeInTheDocument()
      unmount()
    }
    authUser = { role: 'super_admin', is_admin: true, is_super_admin: true }
    render(<Rail activeTab="study" onSelectTab={() => {}} />)
    expect(screen.getByRole('button', { name: 'Quản trị' })).toBeInTheDocument()
    authUser = undefined
  })

  it('nút "Khác" (điện thoại) mở/đóng bảng mục phụ; chọn 1 mục thì bảng tự đóng; Escape cũng đóng', async () => {
    dataMock = { dueCount: 0 }
    const onSelectTab = vi.fn()
    const user = userEvent.setup()
    const { container } = render(<Rail activeTab="study" onSelectTab={onSelectTab} />)
    const more = screen.getByRole('button', { name: 'Khác' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    await user.click(more)
    expect(more).toHaveAttribute('aria-expanded', 'true')
    expect(container.querySelector('.rail')).toHaveClass('more-open')
    await user.click(screen.getByRole('button', { name: 'Thống kê' }))
    expect(onSelectTab).toHaveBeenCalledWith('stats')
    expect(more).toHaveAttribute('aria-expanded', 'false')
    await user.click(more)
    await user.keyboard('{Escape}')
    expect(more).toHaveAttribute('aria-expanded', 'false')
  })

  it('đang ở 1 mục phụ → nút "Khác" được đánh dấu để người dùng biết mình đang ở đâu', () => {
    dataMock = { dueCount: 0 }
    const { rerender } = render(<Rail activeTab="stats" onSelectTab={() => {}} />)
    expect(screen.getByRole('button', { name: 'Khác' })).toHaveClass('active')
    rerender(<Rail activeTab="study" onSelectTab={() => {}} />)
    expect(screen.getByRole('button', { name: 'Khác' })).not.toHaveClass('active')
  })

  it('có nút đổi ngôn ngữ ở cụm rail-bottom, cạnh nút đổi giao diện', () => {
    dataMock = { dueCount: 0 }
    const { container } = render(<Rail activeTab="study" onSelectTab={() => {}} />)
    const button = screen.getByRole('button', { name: /Đổi ngôn ngữ/ })
    expect(container.querySelector('.rail-bottom')).toContainElement(button)
    expect(button).toHaveTextContent('VI')
  })

  it('hiển thị tiếng Anh khi đổi ngôn ngữ (nhãn tab, số nhiều của huy hiệu, Đăng xuất)', async () => {
    await i18n.changeLanguage('en')
    dataMock = { dueCount: 1 }
    const { rerender } = render(<Rail activeTab="study" onSelectTab={() => {}} />)
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Topics' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
    expect(screen.getByLabelText('1 review due')).toBeInTheDocument()
    dataMock = { dueCount: 3 }
    rerender(<Rail activeTab="study" onSelectTab={() => {}} />)
    expect(screen.getByLabelText('3 reviews due')).toBeInTheDocument()
  })
})

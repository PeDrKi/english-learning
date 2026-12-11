import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from '../i18n'
import GlobalShortcuts from './GlobalShortcuts'
import ShortcutsDialog from './ShortcutsDialog'

const onSelectTab = vi.fn()
const onOpenHelp = vi.fn()

function setup({ isSuperAdmin = false, children } = {}) {
  render(
    <>
      <GlobalShortcuts onSelectTab={onSelectTab} onOpenHelp={onOpenHelp} isSuperAdmin={isSuperAdmin} />
      <main>{children}</main>
    </>,
  )
  return userEvent.setup()
}

beforeEach(() => vi.clearAllMocks())

describe('GlobalShortcuts', () => {
  it('"g rồi <chữ cái>" chuyển đúng tab', async () => {
    const user = setup()
    await user.keyboard('gq')
    expect(onSelectTab).toHaveBeenLastCalledWith('quiz')
    await user.keyboard('gw')
    expect(onSelectTab).toHaveBeenLastCalledWith('list')
    await user.keyboard('gg')
    expect(onSelectTab).toHaveBeenLastCalledWith('groups')
    expect(onSelectTab).toHaveBeenCalledTimes(3)
  })

  it('chỉ bấm chữ cái (không có "g" đứng trước), hoặc "g" rồi phím lạ → không làm gì', async () => {
    const user = setup()
    await user.keyboard('q')
    await user.keyboard('gz')
    await user.keyboard('s')
    expect(onSelectTab).not.toHaveBeenCalled()
  })

  it('"g m" (Quản trị) chỉ có tác dụng với super admin', async () => {
    const user = setup()
    await user.keyboard('gm')
    expect(onSelectTab).not.toHaveBeenCalled()
  })

  it('super admin: "g m" mở Quản trị', async () => {
    const user = setup({ isSuperAdmin: true })
    await user.keyboard('gm')
    expect(onSelectTab).toHaveBeenCalledWith('admin')
  })

  it('đang gõ trong ô nhập: "gq", "?" là chữ được gõ vào ô, không phải phím tắt', async () => {
    const user = setup({ children: <input aria-label="ô" /> })
    const input = screen.getByLabelText('ô')
    await user.click(input)
    await user.keyboard('gq?')
    expect(input).toHaveValue('gq?')
    expect(onSelectTab).not.toHaveBeenCalled()
    expect(onOpenHelp).not.toHaveBeenCalled()
  })

  it('đang mở hộp thoại: phím tắt tạm nghỉ', async () => {
    const user = setup({ children: <div role="dialog">hộp thoại</div> })
    await user.keyboard('gq')
    await user.keyboard('{Shift>}[Slash]{/Shift}')
    expect(onSelectTab).not.toHaveBeenCalled()
    expect(onOpenHelp).not.toHaveBeenCalled()
  })

  it('"?" (Shift + /) mở bảng phím tắt', async () => {
    const user = setup()
    await user.keyboard('{Shift>}[Slash]{/Shift}')
    expect(onOpenHelp).toHaveBeenCalledTimes(1)
  })

  it('"/" nhảy vào ô tìm kiếm của màn đang mở và KHÔNG gõ ký tự "/" vào ô', async () => {
    const user = setup({ children: <input type="search" aria-label="Tìm" defaultValue="cũ" /> })
    await user.keyboard('[Slash]')
    const search = screen.getByLabelText('Tìm')
    expect(search).toHaveFocus()
    expect(search).toHaveValue('cũ')
    expect(onOpenHelp).not.toHaveBeenCalled()
  })

  it('màn không có ô tìm kiếm: "/" không gây lỗi', async () => {
    const user = setup()
    await user.keyboard('[Slash]')
    expect(document.body).toHaveFocus()
  })
})

describe('ShortcutsDialog', () => {
  it('liệt kê phím theo nhóm; mục chuyển tab lấy đúng tên tab và chữ cái', () => {
    render(<ShortcutsDialog onClose={() => {}} isSuperAdmin={false} />)
    const dialog = screen.getByRole('dialog', { name: 'Phím tắt' })
    expect(dialog).toHaveTextContent('Lật thẻ')
    expect(dialog).toHaveTextContent('Nghe phát âm')
    const quizRow = screen.getByText('Quiz', { selector: 'dt' }).parentElement
    expect(quizRow).toHaveTextContent('GrồiQ')
    expect(screen.queryByText('Quản trị', { selector: 'dt' })).not.toBeInTheDocument()
  })

  it('super admin thấy thêm phím tới Quản trị; Escape đóng bảng', async () => {
    const onClose = vi.fn()
    render(<ShortcutsDialog onClose={onClose} isSuperAdmin />)
    expect(screen.getByText('Quản trị', { selector: 'dt' }).parentElement).toHaveTextContent('GrồiM')
    await userEvent.setup().keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })

  it('hiển thị tiếng Anh khi đổi ngôn ngữ', async () => {
    await i18n.changeLanguage('en')
    render(<ShortcutsDialog onClose={() => {}} isSuperAdmin={false} />)
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toHaveTextContent('Flip the card')
    expect(screen.getByText('Words', { selector: 'dt' }).parentElement).toHaveTextContent('GthenW')
  })
})

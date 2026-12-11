import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DecksPanel from './DecksPanel'

const createDeck = vi.fn()
const renameDeck = vi.fn()
const deleteDeck = vi.fn()
const setDeckChapter = vi.fn()
const createChapter = vi.fn(async (name) => ({ id: 'c-new', name, group_id: null }))
const renameChapter = vi.fn()
const deleteChapter = vi.fn()
const importWords = vi.fn()
const toast = vi.fn()

let chapters = []
let decks = [
  { id: 'd1', name: 'Cá nhân A', color: '#111', group_id: null },
  { id: 'd2', name: 'Nhóm chung', color: '#222', group_id: 'g1' },
]
const words = [{ id: 'w1', deck_id: 'd1' }]
const groups = [{ id: 'g1', name: 'Lớp IELTS' }]

let groupsMock = { groups, roleByGroupId: new Map(), isSystemAdmin: false }

vi.mock('../contexts/useData', () => ({
  useData: () => ({
    decks,
    chapters,
    words,
    createDeck,
    renameDeck,
    deleteDeck,
    importWords,
    setDeckChapter,
    createChapter,
    renameChapter,
    deleteChapter,
  }),
}))
vi.mock('../contexts/useGroups', () => ({ useGroups: () => groupsMock }))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => () => Promise.resolve(true) }))
vi.mock('../contexts/useCollocations', () => ({
  useCollocations: () => ({ collocations: [], importCollocations: vi.fn() }),
}))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

describe('DecksPanel', () => {
  it('hiện chủ đề cá nhân và chủ đề dùng chung của nhóm ở 2 khối riêng', () => {
    groupsMock = { groups, roleByGroupId: new Map(), isSystemAdmin: false }
    render(<DecksPanel />)
    expect(screen.getByText('Cá nhân A')).toBeInTheDocument()
    expect(screen.getByText('Nhóm chung')).toBeInTheDocument()
    expect(screen.getByText('Chủ đề con dùng chung của nhóm')).toBeInTheDocument()
  })

  it('thành viên thường (không phải trưởng nhóm) KHÔNG thấy nút đổi tên/xoá trên chủ đề nhóm, nhưng vẫn thấy trên chủ đề cá nhân', () => {
    groupsMock = { groups, roleByGroupId: new Map(), isSystemAdmin: false }
    render(<DecksPanel />)
    const personalRow = screen.getByText('Cá nhân A').closest('li')
    expect(within(personalRow).getByLabelText('Sửa chủ đề con Cá nhân A')).toBeInTheDocument()

    const sharedRow = screen.getByText('Nhóm chung').closest('li')
    expect(within(sharedRow).queryByLabelText('Sửa chủ đề con Nhóm chung')).not.toBeInTheDocument()
    expect(within(sharedRow).queryByLabelText('Xoá chủ đề con Nhóm chung')).not.toBeInTheDocument()
  })

  it('trưởng nhóm thấy nút đổi tên/xoá trên chủ đề nhóm', () => {
    groupsMock = { groups, roleByGroupId: new Map([['g1', 'admin']]), isSystemAdmin: false }
    render(<DecksPanel />)
    const sharedRow = screen.getByText('Nhóm chung').closest('li')
    expect(within(sharedRow).getByLabelText('Xoá chủ đề con Nhóm chung')).toBeInTheDocument()
  })

  it('gõ tên rồi bấm Tạo sẽ gọi createDeck với tên đã trim', async () => {
    groupsMock = { groups, roleByGroupId: new Map(), isSystemAdmin: false }
    const user = userEvent.setup()
    render(<DecksPanel />)
    await user.type(screen.getByPlaceholderText('Chủ đề con mới, VD: Bài 1'), '  Du lịch  ')
    await user.click(screen.getByRole('button', { name: 'Tạo' }))
    expect(createDeck).toHaveBeenCalledWith('Du lịch')
  })

  it('bấm "Tạo" nhiều lần liên tiếp trong lúc còn đang chờ mạng chỉ gọi createDeck 1 lần (chống tạo trùng)', async () => {
    groupsMock = { groups, roleByGroupId: new Map(), isSystemAdmin: false }
    let resolveCreate
    createDeck.mockReset()
    createDeck.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve
        }),
    )
    const user = userEvent.setup()
    render(<DecksPanel />)
    await user.type(screen.getByPlaceholderText('Chủ đề con mới, VD: Bài 1'), 'Du lịch')
    const btn = screen.getByRole('button', { name: 'Tạo' })
    await user.click(btn)
    // Trong lúc lệnh đầu còn đang chờ mạng, nút phải bị disabled — bấm thêm không gọi lại.
    expect(btn).toBeDisabled()
    await user.click(btn)
    await user.click(btn)
    expect(createDeck).toHaveBeenCalledTimes(1)
    resolveCreate({ id: 'new' })
    await screen.findByRole('button', { name: 'Tạo' }) // trở lại trạng thái bình thường sau khi xong
    expect(btn).not.toBeDisabled()
  })

  it('bấm "Đổi tên" mở hộp thoại với tên cũ đã focus sẵn; sửa rồi Lưu gọi renameDeck với tên đã trim', async () => {
    groupsMock = { groups, roleByGroupId: new Map(), isSystemAdmin: false }
    const user = userEvent.setup()
    render(<DecksPanel />)
    await user.click(screen.getByLabelText('Sửa chủ đề con Cá nhân A'))

    const dialog = screen.getByRole('dialog', { name: 'Sửa chủ đề con' })
    const input = within(dialog).getByLabelText('Tên chủ đề con')
    expect(input).toHaveValue('Cá nhân A')
    expect(input).toHaveFocus()

    await user.clear(input)
    await user.type(input, '  Du lịch  ')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(renameDeck).toHaveBeenCalledWith('d1', 'Du lịch')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('hộp thoại đổi tên đóng bằng Huỷ, Escape hoặc bấm lớp phủ mà không gọi renameDeck', async () => {
    groupsMock = { groups, roleByGroupId: new Map(), isSystemAdmin: false }
    renameDeck.mockClear()
    const user = userEvent.setup()
    render(<DecksPanel />)
    const openBtn = screen.getByLabelText('Sửa chủ đề con Cá nhân A')

    await user.click(openBtn)
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(openBtn)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(openBtn)
    await user.click(document.querySelector('[data-slot="dialog-overlay"]'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    expect(renameDeck).not.toHaveBeenCalled()
  })

  describe('chủ đề cha (chapter)', () => {
    const baseDecks = decks
    beforeEach(() => {
      groupsMock = { groups, roleByGroupId: new Map(), isSystemAdmin: false }
      chapters = [
        { id: 'c1', name: 'Chương 1', group_id: null },
        { id: 'c2', name: 'Chương 2', group_id: null },
        { id: 'cg', name: 'Chương nhóm', group_id: 'g1' },
      ]
      decks = [
        { id: 'b10', name: 'Bài 10', color: '#111', group_id: null, chapter_id: 'c1' },
        { id: 'b2', name: 'Bài 2', color: '#111', group_id: null, chapter_id: 'c1' },
        { id: 'd1', name: 'Cá nhân A', color: '#111', group_id: null, chapter_id: null },
        { id: 'd2', name: 'Nhóm chung', color: '#222', group_id: 'g1' },
      ]
      vi.clearAllMocks()
    })
    afterEach(() => {
      chapters = []
      decks = baseDecks
    })

    it('xếp chủ đề dưới tiêu đề chương, bài theo thứ tự số (Bài 2 trước Bài 10), chương trống vẫn hiện', () => {
      render(<DecksPanel />)
      const ch1 = screen.getByRole('region', { name: 'Chương 1' })
      const names = within(ch1)
        .getAllByRole('listitem')
        .map((li) => li.textContent)
      expect(names[0]).toContain('Bài 2')
      expect(names[1]).toContain('Bài 10')
      expect(
        within(screen.getByRole('region', { name: 'Chương 2' })).getByText(/Chưa có chủ đề con nào/),
      ).toBeInTheDocument()
      expect(
        within(screen.getAllByRole('region', { name: 'Chưa thuộc chủ đề nào' })[0]).getByText('Cá nhân A'),
      ).toBeInTheDocument()
    })

    it('sửa chủ đề: chỉ cho chọn chương cùng phạm vi, đổi chương gọi setDeckChapter', async () => {
      const user = userEvent.setup()
      render(<DecksPanel />)
      await user.click(screen.getByLabelText('Sửa chủ đề con Cá nhân A'))
      const dialog = screen.getByRole('dialog', { name: 'Sửa chủ đề con' })
      const select = within(dialog).getByLabelText('Chủ đề')
      const options = within(select)
        .getAllByRole('option')
        .map((o) => o.textContent)
      expect(options).toEqual(['Chưa thuộc chủ đề nào', 'Chương 1', 'Chương 2', '+ Tạo chủ đề mới…'])
      await user.selectOptions(select, 'c2')
      await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
      await waitFor(() => expect(setDeckChapter).toHaveBeenCalledWith('d1', 'c2'))
      expect(renameDeck).not.toHaveBeenCalled()
    })

    it('sửa chủ đề: tạo chương mới ngay trong hộp thoại rồi xếp vào đó', async () => {
      const user = userEvent.setup()
      render(<DecksPanel />)
      await user.click(screen.getByLabelText('Sửa chủ đề con Cá nhân A'))
      const dialog = screen.getByRole('dialog', { name: 'Sửa chủ đề con' })
      await user.selectOptions(within(dialog).getByLabelText('Chủ đề'), '__new__')
      await user.type(within(dialog).getByLabelText('Tên chủ đề mới'), 'Chương 3')
      await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
      await waitFor(() => expect(setDeckChapter).toHaveBeenCalledWith('d1', 'c-new'))
      expect(createChapter).toHaveBeenCalledWith('Chương 3', null)
    })

    it('xoá chương hỏi xác nhận rồi gọi deleteChapter', async () => {
      const user = userEvent.setup()
      render(<DecksPanel />)
      await user.click(screen.getByLabelText('Xoá chủ đề Chương 1'))
      await waitFor(() => expect(deleteChapter).toHaveBeenCalledWith(chapters[0]))
    })

    it('thành viên thường không thấy nút sửa/xoá chương của nhóm', () => {
      render(<DecksPanel />)
      expect(screen.queryByLabelText('Xoá chủ đề Chương nhóm')).not.toBeInTheDocument()
      expect(screen.getByLabelText('Xoá chủ đề Chương 1')).toBeInTheDocument()
    })

    it('tạo chủ đề với chương đã chọn sẵn gửi kèm chapterId', async () => {
      const user = userEvent.setup()
      render(<DecksPanel />)
      await user.selectOptions(screen.getByRole('combobox', { name: 'Chủ đề' }), 'c2')
      await user.type(screen.getByPlaceholderText('Chủ đề con mới, VD: Bài 1'), 'Bài 11')
      await user.click(screen.getByRole('button', { name: 'Tạo' }))
      expect(createDeck).toHaveBeenCalledWith('Bài 11', { chapterId: 'c2' })
    })
  })
})

import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import GroupsPanel from './GroupsPanel'

const createGroup = vi.fn().mockResolvedValue({ id: 'g1' })
const joinGroup = vi.fn().mockResolvedValue({ id: 'g2' })
const renameGroup = vi.fn()
const regenerateInviteCode = vi.fn()
const leaveGroup = vi.fn()
const removeMember = vi.fn()
const setMemberRole = vi.fn()
const fetchGroupStats = vi.fn().mockResolvedValue([])
const createGroupDeck = vi.fn()

const user1 = { id: 'u1', email: 'me@x.com' }
const memberList = [
  { user_id: 'u1', email: 'me@x.com', role: 'admin' },
  { user_id: 'u2', email: 'ban@x.com', role: 'member' },
]

let groupsMock = {
  groups: [],
  isSystemAdmin: false,
  membersByGroup: () => memberList,
  createGroup,
  joinGroup,
  renameGroup,
  regenerateInviteCode,
  leaveGroup,
  removeMember,
  setMemberRole,
  fetchGroupStats,
}

vi.mock('../contexts/useAuth', () => ({ useAuth: () => ({ user: user1 }) }))
vi.mock('../contexts/useGroups', () => ({ useGroups: () => groupsMock }))
vi.mock('../contexts/useData', () => ({
  useData: () => ({ decks: [], words: [], createGroupDeck }),
}))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => () => Promise.resolve(true) }))
vi.mock('../contexts/useToast', () => ({ useToast: () => vi.fn() }))

describe('GroupsPanel', () => {
  it('gõ tên nhóm rồi bấm Tạo sẽ gọi createGroup với tên đã trim', async () => {
    groupsMock = { ...groupsMock, groups: [] }
    const user = userEvent.setup()
    render(<GroupsPanel />)
    await user.type(screen.getByPlaceholderText('Ví dụ: Lớp IELTS tối 7'), '  Lớp A1  ')
    await user.click(screen.getByRole('button', { name: 'Tạo' }))
    expect(createGroup).toHaveBeenCalledWith('Lớp A1')
  })

  it('gõ mã mời rồi bấm Tham gia sẽ gọi joinGroup với mã đã trim', async () => {
    groupsMock = { ...groupsMock, groups: [] }
    const user = userEvent.setup()
    render(<GroupsPanel />)
    await user.type(screen.getByPlaceholderText('Mã mời từ trưởng nhóm'), '  ABC123  ')
    await user.click(screen.getByRole('button', { name: 'Tham gia' }))
    expect(joinGroup).toHaveBeenCalledWith('ABC123')
  })

  it('thành viên thường KHÔNG thấy mã mời/danh sách thành viên của nhóm', () => {
    groupsMock = { ...groupsMock, groups: [{ id: 'g1', name: 'Nhóm X', myRole: 'member', invite_code: 'X1' }] }
    render(<GroupsPanel />)
    expect(screen.getByText('Nhóm X')).toBeInTheDocument()
    expect(screen.queryByText('Mã mời:')).not.toBeInTheDocument()
    expect(screen.queryByText(/Thành viên \(/)).not.toBeInTheDocument()
  })

  it('trưởng nhóm thấy mã mời + danh sách thành viên, có nút Xoá cho người khác nhưng không có cho chính mình', () => {
    groupsMock = { ...groupsMock, groups: [{ id: 'g1', name: 'Nhóm X', myRole: 'admin', invite_code: 'X1' }] }
    render(<GroupsPanel />)
    expect(screen.getByText('X1')).toBeInTheDocument()
    const myRow = screen.getByText(/me@x\.com/).closest('tr')
    expect(within(myRow).queryByRole('button', { name: 'Xoá' })).not.toBeInTheDocument()
    const otherRow = screen.getByText('ban@x.com').closest('tr')
    expect(within(otherRow).getByRole('button', { name: 'Xoá' })).toBeInTheDocument()
  })

  it('trưởng nhóm duy nhất bấm "Rời nhóm" khi còn thành viên khác → KHÔNG rời, phải chuyển quyền trước', async () => {
    groupsMock = { ...groupsMock, groups: [{ id: 'g1', name: 'Nhóm X', myRole: 'admin', invite_code: 'X1' }] }
    leaveGroup.mockClear()
    const user = userEvent.setup()
    render(<GroupsPanel />)
    await user.click(screen.getByRole('button', { name: 'Rời nhóm' }))
    expect(leaveGroup).not.toHaveBeenCalled()
  })

  it('bấm "Đặt làm trưởng nhóm" ở dòng thành viên khác sẽ gọi setMemberRole với vai trò admin', async () => {
    groupsMock = { ...groupsMock, groups: [{ id: 'g1', name: 'Nhóm X', myRole: 'admin', invite_code: 'X1' }] }
    const user = userEvent.setup()
    render(<GroupsPanel />)
    const otherRow = screen.getByText('ban@x.com').closest('tr')
    await user.click(within(otherRow).getByRole('button', { name: 'Đặt làm trưởng nhóm' }))
    expect(setMemberRole).toHaveBeenCalledWith('g1', 'u2', 'admin')
  })

  it('bấm "Tạo chủ đề" nhiều lần liên tiếp trong lúc còn đang chờ mạng chỉ gọi createGroupDeck 1 lần (chống tạo trùng)', async () => {
    groupsMock = { ...groupsMock, groups: [{ id: 'g1', name: 'Nhóm X', myRole: 'admin', invite_code: 'X1' }] }
    let resolveCreate
    createGroupDeck.mockReset()
    createGroupDeck.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve
        }),
    )
    const user = userEvent.setup()
    render(<GroupsPanel />)
    await user.type(screen.getByPlaceholderText('Tên chủ đề con mới'), 'Buổi 1')
    // Nút "Tạo" cuối cùng là nút tạo chủ đề con của nhóm (nút đầu là tạo nhóm mới).
    const btn = screen.getAllByRole('button', { name: 'Tạo' }).at(-1)
    await user.click(btn)
    expect(btn).toBeDisabled()
    await user.click(btn)
    await user.click(btn)
    expect(createGroupDeck).toHaveBeenCalledTimes(1)
    resolveCreate({ id: 'd1' })
    await waitFor(() => expect(btn).not.toBeDisabled())
  })
})

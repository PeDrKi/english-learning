import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CollocationsPanel from './CollocationsPanel'

const createCollocation = vi.fn().mockResolvedValue({ id: 'new' })
const editCollocation = vi.fn().mockResolvedValue(true)
const removeCollocation = vi.fn()
const toast = vi.fn()

const decks = [
  { id: 'dg', name: 'Chủ đề nhóm', group_id: 'g1' },
  { id: 'dp', name: 'Riêng', group_id: null },
]
const rely = {
  id: 'c1',
  user_id: 'me',
  kind: 'prepositional_verb',
  headword: 'rely',
  pattern: 'rely on sb/sth',
  answer: 'on',
  pattern_group: '',
  mistakes: ['in'],
  meaning: 'dựa vào',
  usage_context: '',
  example: 'You can rely on me.',
  deck_id: 'dp',
}
const sharedSuffer = {
  ...rely,
  id: 'c2',
  user_id: 'leader',
  headword: 'suffer',
  pattern: 'suffer from sth',
  answer: 'from',
  mistakes: [],
  meaning: 'chịu đựng, mắc (bệnh)',
  example: '',
  deck_id: 'dg',
}
// "Mẫu động từ" cũ còn sót (loại đã bỏ): không có tab nào hiện nó.
const prevent = {
  ...rely,
  id: 'c3',
  kind: 'verb_pattern',
  headword: 'prevent',
  pattern: 'prevent sb from V-ing',
  answer: 'sb from V-ing',
  pattern_group: 'V + sb + from + V-ing',
  mistakes: ['sb to V'],
  meaning: 'ngăn ai làm gì',
  example: '',
  deck_id: null,
}
const ALL = [rely, sharedSuffer, prevent]

let collocations = ALL
vi.mock('../contexts/useCollocations', () => ({
  useCollocations: () => ({ collocations, createCollocation, editCollocation, removeCollocation }),
}))
vi.mock('../contexts/useData', () => ({ useData: () => ({ decks, chapters: [] }) }))
// Mình là THÀNH VIÊN thường (không phải trưởng nhóm) của nhóm g1.
vi.mock('../contexts/useGroups', () => ({
  useGroups: () => ({
    groups: [{ id: 'g1', name: 'Lớp B1' }],
    roleByGroupId: new Map([['g1', 'member']]),
    isSystemAdmin: false,
  }),
}))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => () => Promise.resolve(true) }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

async function fillForm(user, { kind, headwordLabel, answerLabel, headword, answer, meaning, mistakes }) {
  const dialog = screen.getByRole('dialog')
  if (kind) await user.selectOptions(within(dialog).getByLabelText('Loại'), kind)
  await user.type(within(dialog).getByLabelText(headwordLabel), headword)
  await user.type(within(dialog).getByLabelText(answerLabel), answer)
  await user.type(within(dialog).getByLabelText('Nghĩa tiếng Việt'), meaning)
  if (mistakes) await user.type(within(dialog).getByLabelText('Lỗi hay gặp (không bắt buộc)'), mistakes)
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
}

describe('CollocationsPanel', () => {
  it('chia 6 tab có đếm số; mỗi tab chỉ hiện đúng loại, kèm dạng sai hay gặp', async () => {
    collocations = ALL
    const user = userEvent.setup()
    render(<CollocationsPanel />)
    expect(screen.getAllByRole('tab')).toHaveLength(6)
    expect(screen.queryByRole('tab', { name: /Mẫu động từ/ })).not.toBeInTheDocument()
    expect(screen.getByText('Chưa có mục nào trong "Phrasal Verbs"')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /Prepositional Verbs.*\(2\)/ }))
    expect(screen.getByText('rely on sb/sth')).toBeInTheDocument()
    expect(screen.getByText('suffer from sth')).toBeInTheDocument()
    expect(screen.queryByText('prevent sb from V-ing')).not.toBeInTheDocument()
    expect(screen.getByText('✗ rely in sb/sth')).toBeInTheDocument()
  })

  it('mục trong chủ đề nhóm: thành viên thường không thấy nút sửa/xoá; mục riêng thì có', async () => {
    collocations = ALL
    const user = userEvent.setup()
    render(<CollocationsPanel />)
    await user.click(screen.getByRole('tab', { name: /^Prepositional Verbs/ }))
    expect(screen.getByRole('button', { name: 'Sửa "rely on sb/sth"' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sửa "suffer from sth"' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Xoá "suffer from sth"' })).not.toBeInTheDocument()
  })

  it('tìm theo nghĩa', async () => {
    collocations = ALL
    const user = userEvent.setup()
    render(<CollocationsPanel />)
    await user.click(screen.getByRole('tab', { name: /^Prepositional Verbs/ }))
    await user.type(screen.getByRole('searchbox'), 'bệnh')
    expect(screen.getByText('suffer from sth')).toBeInTheDocument()
    expect(screen.queryByText('rely on sb/sth')).not.toBeInTheDocument()
  })

  it('thêm mục: chọn loại, để trống cấu trúc thì gửi "từ gốc + giới từ", tách lỗi hay gặp', async () => {
    collocations = []
    createCollocation.mockClear()
    const user = userEvent.setup()
    render(<CollocationsPanel />)
    await user.click(screen.getAllByRole('button', { name: '+ Thêm mục' })[0])
    await fillForm(user, {
      kind: 'adjective_prep',
      headwordLabel: 'Tính từ',
      answerLabel: 'Giới từ đi kèm',
      headword: 'interested',
      answer: 'in',
      meaning: 'quan tâm đến',
      mistakes: 'on, about',
    })
    expect(createCollocation).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'adjective_prep',
        headword: 'interested',
        answer: 'in',
        pattern: 'interested in',
        mistakes: ['on', 'about'],
        deck_id: null,
      }),
    )
  })

  it('đáp án trùng một lỗi hay gặp: báo lỗi, không gửi', async () => {
    collocations = []
    createCollocation.mockClear()
    const user = userEvent.setup()
    render(<CollocationsPanel />)
    await user.click(screen.getAllByRole('button', { name: '+ Thêm mục' })[0])
    await fillForm(user, {
      headwordLabel: 'Động từ',
      answerLabel: 'Tiểu từ (particle)',
      headword: 'give',
      answer: 'up',
      meaning: 'từ bỏ',
      mistakes: 'off, UP',
    })
    expect(createCollocation).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('trùng với một lỗi hay gặp'), 'error')
  })

  it('không có bộ có sẵn: màn trống chỉ mời tự thêm mục', async () => {
    collocations = []
    const user = userEvent.setup()
    render(<CollocationsPanel />)
    expect(screen.queryByRole('button', { name: 'Thêm bộ có sẵn' })).not.toBeInTheDocument()
    const adds = screen.getAllByRole('button', { name: '+ Thêm mục' })
    expect(adds).toHaveLength(2) // nút trên đầu trang + nút ở màn trống
    await user.click(adds[1])
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('Verb + Noun: để trống cấu trúc thì ghép "động từ + danh từ"', async () => {
    collocations = []
    createCollocation.mockClear()
    const user = userEvent.setup()
    render(<CollocationsPanel />)
    await user.click(screen.getAllByRole('button', { name: '+ Thêm mục' })[0])
    await fillForm(user, {
      kind: 'verb_noun',
      headwordLabel: 'Danh từ',
      answerLabel: 'Động từ đi kèm',
      headword: 'a decision',
      answer: 'make',
      meaning: 'quyết định',
      mistakes: 'do',
    })
    expect(createCollocation).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'verb_noun',
        headword: 'a decision',
        answer: 'make',
        pattern: 'make a decision',
      }),
    )
  })
})

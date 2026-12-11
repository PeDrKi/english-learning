import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ReviewQueue from './ReviewQueue'
import SuggestionDialog from './SuggestionDialog'

const api = vi.hoisted(() => ({
  listDeckSuggestions: vi.fn(),
  acceptSuggestion: vi.fn(),
  rejectSuggestion: vi.fn(),
  createSuggestion: vi.fn(),
}))
vi.mock('../api/communityApi', () => api)
const toast = vi.fn()
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))
let confirmAnswer = true
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => () => Promise.resolve(confirmAnswer) }))

const current = { word: 'banana', meaning: 'nghĩa', meaning_en: '', example: '', ipa: '' }
const editSuggestion = {
  id: 's1',
  kind: 'edit',
  base: current,
  current,
  proposed: { meaning: 'quả chuối' },
  reason: 'nghĩa đang sai',
  author_name: null,
  author_tag: '3FA2',
  conflict: false,
}

beforeEach(() => {
  vi.clearAllMocks()
  confirmAnswer = true
  api.listDeckSuggestions.mockResolvedValue({ data: [editSuggestion], error: null })
  api.acceptSuggestion.mockResolvedValue({ data: {}, error: null })
  api.rejectSuggestion.mockResolvedValue({ data: {}, error: null })
  api.createSuggestion.mockResolvedValue({ data: {}, error: null })
})

describe('ReviewQueue', () => {
  it('hiện bản hiện tại / bản đề xuất, lý do, tên người đề xuất; Đồng ý kèm ghi chú', async () => {
    const onChanged = vi.fn()
    const user = userEvent.setup()
    render(<ReviewQueue deckId="d1" onChanged={onChanged} />)
    expect(await screen.findByText('quả chuối')).toBeInTheDocument()
    expect(screen.getByText('nghĩa')).toBeInTheDocument()
    expect(screen.getByText('💬 nghĩa đang sai')).toBeInTheDocument()
    expect(screen.getByText('từ Người học #3FA2')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Ghi chú gửi người đề xuất'), 'Cảm ơn!')
    await user.click(screen.getByRole('button', { name: 'Đồng ý' }))
    expect(api.acceptSuggestion).toHaveBeenCalledWith('s1', { note: 'Cảm ơn!' })
    await vi.waitFor(() => expect(onChanged).toHaveBeenCalled())
  })

  it('xung đột: máy chủ báo 409 → hỏi lại, đồng ý thì gửi force; huỷ thì thôi', async () => {
    api.acceptSuggestion.mockResolvedValueOnce({ data: null, error: { code: 'suggestion_conflict', status: 409 } })
    const user = userEvent.setup()
    render(<ReviewQueue deckId="d1" />)
    await user.click(await screen.findByRole('button', { name: 'Đồng ý' }))
    await vi.waitFor(() => expect(api.acceptSuggestion).toHaveBeenLastCalledWith('s1', { note: '', force: true }))

    confirmAnswer = false
    api.acceptSuggestion.mockClear()
    api.acceptSuggestion.mockResolvedValueOnce({ data: null, error: { code: 'suggestion_conflict', status: 409 } })
    await user.click(screen.getByRole('button', { name: 'Đồng ý' }))
    await vi.waitFor(() => expect(api.acceptSuggestion).toHaveBeenCalledTimes(1))
  })

  it('Từ chối gửi ghi chú; hàng chờ trống thì báo không có gì', async () => {
    const user = userEvent.setup()
    render(<ReviewQueue deckId="d1" />)
    await user.click(await screen.findByRole('button', { name: 'Từ chối' }))
    expect(api.rejectSuggestion).toHaveBeenCalledWith('s1', '')

    api.listDeckSuggestions.mockResolvedValue({ data: [], error: null })
    render(<ReviewQueue deckId="d2" />)
    expect(await screen.findByText('Không có đề xuất nào đang chờ.')).toBeInTheDocument()
  })
})

describe('SuggestionDialog', () => {
  const word = { id: 'w1', ...current }

  it('sửa: điền sẵn nội dung hiện tại, chỉ gửi trường đã đổi; chưa đổi gì thì không gửi được', async () => {
    const user = userEvent.setup()
    render(<SuggestionDialog deckId="d1" kind="edit" word={word} onClose={vi.fn()} />)
    const send = screen.getByRole('button', { name: 'Gửi đề xuất' })
    expect(send).toBeDisabled()
    const meaning = screen.getByLabelText('Nghĩa tiếng Việt')
    expect(meaning).toHaveValue('nghĩa')
    await user.clear(meaning)
    await user.type(meaning, 'quả chuối')
    await user.click(send)
    expect(api.createSuggestion).toHaveBeenCalledWith('d1', {
      kind: 'edit',
      word_id: 'w1',
      proposed: { meaning: 'quả chuối' },
      reason: '',
    })
  })

  it('xoá: bắt buộc lý do, không có ô nội dung từ', async () => {
    const user = userEvent.setup()
    render(<SuggestionDialog deckId="d1" kind="delete" word={word} onClose={vi.fn()} />)
    expect(screen.queryByLabelText('Nghĩa tiếng Việt')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gửi đề xuất' })).toBeDisabled()
    await user.type(screen.getByLabelText('Lý do muốn xoá'), 'trùng từ khác')
    await user.click(screen.getByRole('button', { name: 'Gửi đề xuất' }))
    expect(api.createSuggestion).toHaveBeenCalledWith('d1', { kind: 'delete', word_id: 'w1', reason: 'trùng từ khác' })
  })
})

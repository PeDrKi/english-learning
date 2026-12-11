import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PhrasesPanel from './PhrasesPanel'

const createPhrase = vi.fn()
const editPhrase = vi.fn()
const removePhrase = vi.fn()

const decks = [{ id: 'd1', name: 'Công việc', color: '#111' }]
const phrase1 = {
  id: 'p1',
  phrase: 'Break a leg!',
  meaning: 'Chúc may mắn',
  usage_context: 'Nói trước khi ai đó biểu diễn/thi',
  example: 'Break a leg at your exam tomorrow!',
  formality: 'informal',
  deck_id: null,
}
const phrase2 = {
  id: 'p2',
  phrase: 'To whom it may concern',
  meaning: 'Kính gửi (không rõ người nhận)',
  usage_context: 'Mở đầu thư trang trọng khi không biết tên người nhận',
  example: '',
  formality: 'formal',
  deck_id: 'd1',
}

let phrasesMock = { phrases: [phrase1, phrase2], createPhrase, editPhrase, removePhrase }
vi.mock('../contexts/usePhrases', () => ({ usePhrases: () => phrasesMock }))
vi.mock('../contexts/useData', () => ({ useData: () => ({ decks }) }))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => () => Promise.resolve(true) }))

describe('PhrasesPanel — danh sách', () => {
  it('chưa có câu nào: hiện empty state, nút "+ Thêm câu" trên topbar vẫn mở được form thêm', async () => {
    phrasesMock = { phrases: [], createPhrase, editPhrase, removePhrase }
    const user = userEvent.setup()
    render(<PhrasesPanel />)
    expect(screen.getByText('Chưa có câu giao tiếp nào')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '+ Thêm câu' }))
    expect(screen.getByRole('dialog', { name: 'Thêm câu giao tiếp' })).toBeInTheDocument()
  })

  it('liệt kê đủ câu, đúng nhãn mức độ và chủ đề', () => {
    phrasesMock = { phrases: [phrase1, phrase2], createPhrase, editPhrase, removePhrase }
    render(<PhrasesPanel />)
    const row1 = screen.getByText('Break a leg!').closest('li')
    expect(within(row1).getByText('Thân mật')).toBeInTheDocument()
    const row2 = screen.getByText('To whom it may concern').closest('li')
    expect(within(row2).getByText('Trang trọng')).toBeInTheDocument()
    expect(within(row2).getByText('Công việc')).toBeInTheDocument()
  })

  it('lọc theo mức độ: chỉ còn câu đúng mức độ đó', async () => {
    phrasesMock = { phrases: [phrase1, phrase2], createPhrase, editPhrase, removePhrase }
    const user = userEvent.setup()
    render(<PhrasesPanel />)
    await user.selectOptions(screen.getByLabelText('Lọc theo mức độ'), 'formal')
    expect(screen.queryByText('Break a leg!')).not.toBeInTheDocument()
    expect(screen.getByText('To whom it may concern')).toBeInTheDocument()
  })

  it('tìm kiếm theo nghĩa: lọc đúng câu khớp, không khớp thì báo "Không tìm thấy"', async () => {
    phrasesMock = { phrases: [phrase1, phrase2], createPhrase, editPhrase, removePhrase }
    const user = userEvent.setup()
    render(<PhrasesPanel />)
    await user.type(screen.getByLabelText('Tìm câu, nghĩa hoặc trường hợp sử dụng'), 'may mắn')
    expect(screen.getByText('Break a leg!')).toBeInTheDocument()
    expect(screen.queryByText('To whom it may concern')).not.toBeInTheDocument()

    await user.clear(screen.getByLabelText('Tìm câu, nghĩa hoặc trường hợp sử dụng'))
    await user.type(screen.getByLabelText('Tìm câu, nghĩa hoặc trường hợp sử dụng'), 'không tồn tại xyz')
    expect(screen.getByText('Không tìm thấy')).toBeInTheDocument()
  })

  it('bấm Xoá (sau khi xác nhận) gọi removePhrase đúng id', async () => {
    phrasesMock = { phrases: [phrase1], createPhrase, editPhrase, removePhrase }
    const user = userEvent.setup()
    render(<PhrasesPanel />)
    await user.click(screen.getByLabelText('Xoá câu "Break a leg!"'))
    expect(removePhrase).toHaveBeenCalledWith('p1')
  })
})

describe('PhrasesPanel — form thêm/sửa', () => {
  it('thêm câu mới: điền đủ trường rồi Lưu gọi createPhrase với đúng payload', async () => {
    phrasesMock = { phrases: [phrase1], createPhrase, editPhrase, removePhrase }
    createPhrase.mockResolvedValue({ id: 'new' })
    const user = userEvent.setup()
    render(<PhrasesPanel />)
    await user.click(screen.getByRole('button', { name: '+ Thêm câu' }))

    await user.type(screen.getByLabelText('Câu / cụm từ tiếng Anh'), 'Long time no see')
    await user.type(screen.getByLabelText('Nghĩa'), 'Lâu rồi không gặp')
    await user.type(screen.getByLabelText('Trường hợp sử dụng'), 'Gặp lại bạn cũ sau thời gian dài')
    await user.click(screen.getByRole('button', { name: 'Thân mật' }))
    await user.selectOptions(screen.getByLabelText('Chủ đề con (không bắt buộc)'), 'd1')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(createPhrase).toHaveBeenCalledWith({
      phrase: 'Long time no see',
      meaning: 'Lâu rồi không gặp',
      usage_context: 'Gặp lại bạn cũ sau thời gian dài',
      example: '',
      formality: 'informal',
      deck_id: 'd1',
    })
  })

  it('không nhập đủ câu/nghĩa: nút Lưu bị disabled', async () => {
    phrasesMock = { phrases: [phrase1], createPhrase, editPhrase, removePhrase }
    const user = userEvent.setup()
    render(<PhrasesPanel />)
    await user.click(screen.getByRole('button', { name: '+ Thêm câu' }))
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
    await user.type(screen.getByLabelText('Câu / cụm từ tiếng Anh'), 'Something')
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
  })

  it('sửa 1 câu: form mở sẵn đúng dữ liệu cũ, Lưu gọi editPhrase với id đúng', async () => {
    phrasesMock = { phrases: [phrase2], createPhrase, editPhrase, removePhrase }
    editPhrase.mockResolvedValue(true)
    const user = userEvent.setup()
    render(<PhrasesPanel />)
    await user.click(screen.getByLabelText('Sửa câu "To whom it may concern"'))

    const dialog = screen.getByRole('dialog', { name: 'Sửa câu giao tiếp' })
    expect(within(dialog).getByLabelText('Câu / cụm từ tiếng Anh')).toHaveValue('To whom it may concern')
    expect(within(dialog).getByLabelText('Nghĩa')).toHaveValue('Kính gửi (không rõ người nhận)')

    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(editPhrase).toHaveBeenCalledWith(
      'p2',
      expect.objectContaining({ phrase: 'To whom it may concern', formality: 'formal', deck_id: 'd1' }),
    )
  })

  it('bấm Huỷ đóng form mà không gọi createPhrase', async () => {
    createPhrase.mockClear()
    phrasesMock = { phrases: [phrase1], createPhrase, editPhrase, removePhrase }
    const user = userEvent.setup()
    render(<PhrasesPanel />)
    await user.click(screen.getByRole('button', { name: '+ Thêm câu' }))
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(createPhrase).not.toHaveBeenCalled()
  })
})

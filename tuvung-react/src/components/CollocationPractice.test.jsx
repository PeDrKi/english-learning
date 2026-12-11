import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CollocationPractice from './CollocationPractice'

const gradeCollocation = vi.fn().mockResolvedValue(true)
// Chưa ôn lần nào (due_at null) → đến hạn ngay.
const rely = {
  id: 'c1',
  kind: 'prepositional_verb',
  headword: 'rely',
  pattern: 'rely on sb/sth',
  answer: 'on',
  mistakes: ['in', 'at'],
  meaning: 'dựa vào',
  example: 'You can rely on me.',
  due_at: null,
}
let collocations = [rely]
vi.mock('../contexts/useCollocations', () => ({ useCollocations: () => ({ collocations, gradeCollocation }) }))

beforeEach(() => {
  gradeCollocation.mockClear()
  localStorage.clear()
  collocations = [rely]
})

describe('CollocationPractice', () => {
  it('chọn đáp án đúng: đục lỗ trong câu ví dụ, báo đúng, bấm Tiếp thì chấm "Tốt" và ghi nguồn quiz', async () => {
    const user = userEvent.setup()
    render(<CollocationPractice kind="prepositional_verb" onBack={vi.fn()} />)
    expect(screen.getByText('dựa vào')).toBeInTheDocument()
    expect(screen.getByText('___')).toBeInTheDocument()
    // Đáp án nhiễu lấy từ lỗi hay gặp.
    for (const opt of ['on', 'in', 'at']) expect(screen.getByRole('button', { name: opt })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'on' }))
    expect(screen.getByRole('status')).toHaveTextContent('Chính xác!')
    expect(screen.getByText('rely on sb/sth')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(gradeCollocation).toHaveBeenCalledWith('c1', expect.objectContaining({ quality: 2, source: 'quiz' }))
    expect(screen.getByText('Xong phiên luyện!')).toBeInTheDocument()
  })

  it('trả lời sai: hiện đáp án đúng, chấm "Quên" và gặp lại mục đó trong phiên', async () => {
    const user = userEvent.setup()
    render(<CollocationPractice kind="prepositional_verb" onBack={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'in' }))
    expect(screen.getByRole('status')).toHaveTextContent('Chưa đúng — đáp án: on')
    await user.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(gradeCollocation).toHaveBeenCalledWith('c1', expect.objectContaining({ quality: 0 }))
    expect(screen.getByText('dựa vào')).toBeInTheDocument() // vẫn còn trong phiên
  })

  it('chế độ tự gõ: nhớ lựa chọn chế độ, chấm theo nội dung gõ (bỏ qua hoa/thường)', async () => {
    const user = userEvent.setup()
    render(<CollocationPractice kind="prepositional_verb" onBack={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Tự gõ' }))
    expect(localStorage.getItem('tv_collocation_mode')).toBe('typing')
    await user.type(screen.getByLabelText('Phần còn thiếu'), 'ON{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('Chính xác!')
  })

  it('thẻ ghi nhớ: lật thẻ rồi tự chấm 4 mức, ghi nguồn study', async () => {
    localStorage.setItem('tv_collocation_mode', 'flashcard')
    const user = userEvent.setup()
    render(<CollocationPractice kind="prepositional_verb" onBack={vi.fn()} />)
    expect(screen.getByText('rely')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Xem đáp án' }))
    expect(screen.getByText('rely on sb/sth')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Dễ/ }))
    expect(gradeCollocation).toHaveBeenCalledWith('c1', expect.objectContaining({ quality: 3, source: 'study' }))
  })

  it('không có mục nào đến hạn của loại này: báo và cho quay về', async () => {
    const onBack = vi.fn()
    const user = userEvent.setup()
    render(<CollocationPractice kind="noun_prep" onBack={onBack} />)
    expect(screen.getByText('Chưa có mục nào đến hạn')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Về danh sách' }))
    expect(onBack).toHaveBeenCalled()
  })
})

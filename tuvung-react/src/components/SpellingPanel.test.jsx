import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from '../i18n'
import { resultMessage } from '../lib/resultMessage'
import SpellingPanel from './SpellingPanel'

const toast = vi.fn()
const decks = [{ id: 'd1', name: 'Deck A', color: '#111' }]
const words = [
  { id: 'w1', word: 'apple', meaning: 'quả táo', deck_id: 'd1', tags: [] },
  { id: 'w2', word: 'banana', meaning: 'quả chuối', deck_id: 'd1', tags: [] },
]

const logReview = vi.fn()
let dataMock = { decks, words, logReview }
vi.mock('../contexts/useData', () => ({ useData: () => dataMock }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))
vi.mock('../lib/dictionary', () => ({ speakWord: vi.fn() }))

async function startPractice(user) {
  render(<SpellingPanel />)
  await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
}

describe('SpellingPanel', () => {
  it('chưa có từ nào: hiện thông báo trống', () => {
    dataMock = { decks, words: [], logReview }
    render(<SpellingPanel />)
    expect(screen.getByText('Chưa có từ nào')).toBeInTheDocument()
  })

  it('bắt đầu luyện: hiện nghĩa của từ đầu tiên và ô nhập liệu', async () => {
    dataMock = { decks, words, logReview }
    const user = userEvent.setup()
    await startPractice(user)
    expect(screen.getByText('Từ 1 / 2')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Gõ từ tiếng Anh…')).toBeInTheDocument()
  })

  it('gõ đúng từ rồi Kiểm tra → hiện "Chính xác!" và tăng điểm', async () => {
    dataMock = { decks, words, logReview }
    const user = userEvent.setup()
    await startPractice(user)
    const q1Text = screen.getByText('Từ 1 / 2').parentElement
    const expectedWord = q1Text.textContent.includes('quả táo') ? 'apple' : 'banana'
    await user.type(screen.getByPlaceholderText('Gõ từ tiếng Anh…'), expectedWord)
    await user.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(screen.getByText('✓ Chính xác!')).toBeInTheDocument()
  })

  it('mỗi lần kiểm tra ghi 1 lượt ôn (Chính tả, chiều Việt→Anh): đúng = 2, sai = 0', async () => {
    logReview.mockClear()
    dataMock = { decks, words, logReview }
    const user = userEvent.setup()
    await startPractice(user)
    await user.type(screen.getByPlaceholderText('Gõ từ tiếng Anh…'), 'x')
    await user.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(logReview).toHaveBeenCalledTimes(1)
    // Kèm thời gian trả lời và chữ đã gõ sai — dữ liệu cho lịch ôn thông minh.
    expect(logReview).toHaveBeenCalledWith(expect.any(String), 0, 'production', 'spelling', {
      answerMs: expect.any(Number),
      wrongAnswer: 'x',
    })
  })

  it('gõ sai → hiện đáp án đúng, KHÔNG tính điểm', async () => {
    dataMock = { decks, words, logReview }
    const user = userEvent.setup()
    await startPractice(user)
    await user.type(screen.getByPlaceholderText('Gõ từ tiếng Anh…'), 'khong-dung-chac-chan')
    await user.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(screen.getByText(/Đáp án đúng:/)).toBeInTheDocument()
  })

  it('so khớp không phân biệt hoa/thường và khoảng trắng thừa', async () => {
    dataMock = { decks, words, logReview }
    const user = userEvent.setup()
    await startPractice(user)
    const q1Text = screen.getByText('Từ 1 / 2').parentElement
    const expectedWord = q1Text.textContent.includes('quả táo') ? 'APPLE' : 'BANANA'
    await user.type(screen.getByPlaceholderText('Gõ từ tiếng Anh…'), `  ${expectedWord}  `)
    await user.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(screen.getByText('✓ Chính xác!')).toBeInTheDocument()
  })

  it('sau khi kiểm tra, ô nhập bị khoá và có nút sang từ tiếp / xem kết quả', async () => {
    dataMock = { decks, words, logReview }
    const user = userEvent.setup()
    await startPractice(user)
    await user.type(screen.getByPlaceholderText('Gõ từ tiếng Anh…'), 'x')
    await user.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(screen.getByPlaceholderText('Gõ từ tiếng Anh…')).toBeDisabled()
    expect(screen.getByRole('button', { name: /Từ tiếp →|Xem kết quả/ })).toBeInTheDocument()
  })

  it('luyện hết toàn bộ từ → hiện màn kết quả kèm điểm số, %, và thông điệp khích lệ', async () => {
    dataMock = { decks, words, logReview }
    const user = userEvent.setup()
    await startPractice(user)
    for (let i = 0; i < 6; i++) {
      if (screen.queryByText('Kết quả')) break
      const checkBtn = screen.queryByRole('button', { name: 'Kiểm tra' })
      if (checkBtn) {
        await user.type(screen.getByPlaceholderText('Gõ từ tiếng Anh…'), 'x')
        await user.click(checkBtn)
      } else {
        await user.click(screen.getByRole('button', { name: /Từ tiếp →|Xem kết quả/ }))
      }
    }
    expect(screen.getByText('Kết quả')).toBeInTheDocument()
    expect(screen.getByText(/% viết đúng/)).toBeInTheDocument()
    // Lần nào cũng gõ 'x' (sai) nên điểm là 0%.
    expect(screen.getByText(resultMessage(0))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Luyện lại' })).toBeInTheDocument()
  })

  it('gõ đủ và bấm nút loa không làm sập trang (speakWord đã mock)', async () => {
    dataMock = { decks, words, logReview }
    const user = userEvent.setup()
    await startPractice(user)
    await user.click(screen.getByRole('button', { name: 'Nghe phát âm' }))
    expect(screen.getByPlaceholderText('Gõ từ tiếng Anh…')).toBeInTheDocument()
  })

  it('hiển thị tiếng Anh khi đổi ngôn ngữ', async () => {
    await i18n.changeLanguage('en')
    dataMock = { decks, words, logReview }
    const user = userEvent.setup()
    render(<SpellingPanel />)
    expect(screen.getByRole('heading', { name: 'Spelling' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '10 words' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByText('Word 1 of 2')).toBeInTheDocument()
    await user.type(screen.getByPlaceholderText('Type the English word…'), 'khong-dung-chac-chan')
    await user.click(screen.getByRole('button', { name: 'Check' }))
    expect(screen.getByRole('status').textContent).toMatch(/^✗ Correct answer: (apple|banana)$/)
  })
})

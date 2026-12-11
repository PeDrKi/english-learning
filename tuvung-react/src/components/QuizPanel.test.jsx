import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from '../i18n'
import { resultMessage } from '../lib/resultMessage'
import QuizPanel from './QuizPanel'

const patchWordLocal = vi.fn()
const updateWord = vi.fn()
const logReview = vi.fn()
const toast = vi.fn()

// 4 từ, nghĩa khác nhau hoàn toàn — đủ để luôn build được 4 lựa chọn không trùng chữ.
const decks = [{ id: 'd1', name: 'Deck A', color: '#111' }]
const words = [
  { id: 'w1', word: 'apple', meaning: 'quả táo', deck_id: 'd1', tags: [], quiz_correct: 0, quiz_wrong: 0 },
  { id: 'w2', word: 'banana', meaning: 'quả chuối', deck_id: 'd1', tags: [], quiz_correct: 0, quiz_wrong: 0 },
  { id: 'w3', word: 'cat', meaning: 'con mèo', deck_id: 'd1', tags: [], quiz_correct: 0, quiz_wrong: 0 },
  { id: 'w4', word: 'dog', meaning: 'con chó', deck_id: 'd1', tags: [], quiz_correct: 0, quiz_wrong: 0 },
]

let dataMock = { decks, words, patchWordLocal, updateWord, logReview }
vi.mock('../contexts/useData', () => ({ useData: () => dataMock }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

// Ở màn câu hỏi chỉ có 4 nút đáp án + (sau khi trả lời) nút sang câu tiếp — lọc nút đó ra.
const NEXT_NAME = /Câu tiếp →|Xem kết quả/
function getOptions() {
  return screen.getAllByRole('button').filter((b) => !NEXT_NAME.test(b.textContent))
}
// Trạng thái đúng/sai đọc qua tên trợ năng của nút (chữ ẩn cho trình đọc màn hình), không qua class.
const isCorrect = (b) => b.textContent.includes('— đáp án đúng')
const isWrong = (b) => b.textContent.includes('— bạn đã chọn, không đúng')

async function startQuiz(user) {
  render(<QuizPanel />)
  await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
}

describe('QuizPanel', () => {
  it('chưa đủ 4 từ: hiện thông báo trống, không cho vào màn thiết lập', () => {
    dataMock = { decks, words: words.slice(0, 2), patchWordLocal, updateWord, logReview }
    render(<QuizPanel />)
    expect(screen.getByText('Cần ít nhất 4 từ để làm quiz')).toBeInTheDocument()
  })

  it('đủ từ: màn thiết lập có nút Bắt đầu, bấm vào sẽ hiện câu hỏi đầu tiên', async () => {
    dataMock = { decks, words, patchWordLocal, updateWord, logReview }
    const user = userEvent.setup()
    await startQuiz(user)
    // Mặc định count=5, nhưng chỉ có 4 từ nên min(count, pool.length) = 4 câu thực tế.
    expect(screen.getByText('Câu 1 / 4')).toBeInTheDocument()
  })

  it('mỗi câu hỏi luôn có đúng 4 lựa chọn, không lựa chọn nào trùng chữ nhau', async () => {
    dataMock = { decks, words, patchWordLocal, updateWord, logReview }
    const user = userEvent.setup()
    await startQuiz(user)
    const options = getOptions()
    expect(options).toHaveLength(4)
    const texts = options.map((o) => o.textContent)
    expect(new Set(texts).size).toBe(4)
  })

  it('chọn 1 đáp án: đáp án đúng luôn được đánh dấu đúng, có nút để sang câu tiếp', async () => {
    dataMock = { decks, words, patchWordLocal, updateWord, logReview }
    const user = userEvent.setup()
    await startQuiz(user)
    const options = getOptions()
    await user.click(options[0])
    // Đáp án đúng luôn được đánh dấu dù người dùng chọn đúng hay sai — không assert trước
    // NÚT nào là đáp án đúng vì thứ tự lựa chọn bị xáo trộn ngẫu nhiên (shuffle) mỗi lần chạy.
    const afterClick = getOptions()
    expect(afterClick).toHaveLength(4)
    expect(afterClick.filter(isCorrect)).toHaveLength(1)
    // Không chỉ dựa vào màu: nút đúng có kèm icon.
    expect(afterClick.find(isCorrect).querySelector('svg')).toBeTruthy()
    // Sau khi trả lời, cả 4 lựa chọn bị khoá.
    afterClick.forEach((b) => expect(b).toBeDisabled())
    expect(patchWordLocal).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: NEXT_NAME })).toBeInTheDocument()
  })

  it('chọn sai: đáp án đã chọn được đánh dấu sai, đáp án đúng vẫn được đánh dấu đúng', async () => {
    dataMock = { decks, words, patchWordLocal, updateWord, logReview }
    const user = userEvent.setup()
    await startQuiz(user)
    const options = getOptions()
    await user.click(options[0])
    const after = getOptions()
    const chosenIsCorrect = isCorrect(after[0])
    // Chỉ khẳng định trạng thái sai khi lựa chọn vừa bấm (ngẫu nhiên do shuffle) thực sự là sai —
    // nếu tình cờ bấm trúng đáp án đúng thì nhánh sai không có gì để kiểm tra ở lượt chạy này.
    if (!chosenIsCorrect) {
      expect(isWrong(after[0])).toBe(true)
      expect(after[0].querySelector('svg')).toBeTruthy()
    }
    expect(after.filter(isCorrect)).toHaveLength(1)
    // Câu trả lời được tính vào mục tiêu ngày / chuỗi ngày học (nguồn Quiz).
    // Kèm thời gian trả lời; chọn sai thì kèm đáp án đã chọn — dữ liệu cho lịch ôn thông minh.
    expect(logReview).toHaveBeenLastCalledWith(expect.any(String), chosenIsCorrect ? 2 : 0, 'recognition', 'quiz', {
      answerMs: expect.any(Number),
      wrongAnswer: chosenIsCorrect ? undefined : expect.any(String),
    })
  })

  it('trả lời hết toàn bộ câu hỏi → hiện màn kết quả với điểm số và % đúng', async () => {
    dataMock = { decks, words, patchWordLocal, updateWord, logReview }
    const user = userEvent.setup()
    await startQuiz(user)
    // Chỉ có 4 từ nên dù count mặc định là 5, thực tế sẽ tạo tối đa 4 câu — trả lời cho tới khi ra kết quả.
    for (let i = 0; i < 10; i++) {
      const nextBtn = screen.queryByRole('button', { name: NEXT_NAME })
      if (!nextBtn) {
        const options = getOptions()
        if (options.length === 0) break
        await user.click(options[0])
      } else {
        await user.click(nextBtn)
      }
      if (screen.queryByText('Kết quả')) break
    }
    expect(screen.getByText('Kết quả')).toBeInTheDocument()
    expect(screen.getByText(/% chính xác/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Làm lại' })).toBeInTheDocument()
  })

  it('màn kết quả hiện thông điệp khích lệ (resultMessage) tương ứng % điểm', async () => {
    dataMock = { decks, words, patchWordLocal, updateWord, logReview }
    const user = userEvent.setup()
    await startQuiz(user)
    for (let i = 0; i < 10; i++) {
      const nextBtn = screen.queryByRole('button', { name: NEXT_NAME })
      if (!nextBtn) {
        const options = getOptions()
        if (options.length === 0) break
        await user.click(options[0])
      } else {
        await user.click(nextBtn)
      }
      if (screen.queryByText('Kết quả')) break
    }
    const pct = Number(screen.getByText(/% chính xác/).textContent.match(/(\d+)%/)[1])
    expect(screen.getByText(resultMessage(pct))).toBeInTheDocument()
  })

  it('phím số 1-4 cũng chọn được đáp án (không chỉ bấm chuột)', async () => {
    dataMock = { decks, words, patchWordLocal, updateWord, logReview }
    const user = userEvent.setup()
    await startQuiz(user)
    await user.keyboard('1')
    const options = getOptions()
    expect(options.filter(isCorrect)).toHaveLength(1)
    expect(screen.getByRole('button', { name: NEXT_NAME })).toBeInTheDocument()
  })

  // Từ đang được hỏi hiện ở đầu màn; từ đó suy ra nghĩa đúng theo bộ từ mẫu, nên chọn được
  // đáp án đúng/sai một cách chắc chắn thay vì phụ thuộc vào thứ tự đã bị xáo trộn.
  const meaningOf = (word) => words.find((w) => w.word === word).meaning
  const currentWord = () => screen.getByText(/^(apple|banana|cat|dog)$/).textContent

  async function answerAll(user, { correct }) {
    for (let i = 0; i < 12; i++) {
      if (screen.queryByText('Kết quả')) break
      const want = meaningOf(currentWord())
      const opts = getOptions()
      const target = correct
        ? opts.find((o) => o.textContent.includes(want))
        : opts.find((o) => !o.textContent.includes(want))
      await user.click(target)
      const next = screen.queryByRole('button', { name: NEXT_NAME })
      if (next) await user.click(next)
    }
  }

  it('sai câu nào thì màn kết quả liệt kê đúng từ đó, kèm đáp án đúng và đáp án đã chọn', async () => {
    dataMock = { decks, words, patchWordLocal, updateWord, logReview }
    const user = userEvent.setup()
    await startQuiz(user)
    await answerAll(user, { correct: false })

    expect(screen.getByText('Kết quả')).toBeInTheDocument()
    expect(screen.getByText('0/4')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '4 từ cần xem lại' })).toBeInTheDocument()
    // Cả 4 từ đều sai nên cả 4 phải có mặt, mỗi từ kèm nghĩa đúng của chính nó.
    words.forEach((w) => {
      expect(screen.getByText(w.word)).toBeInTheDocument()
      expect(screen.getByText(`Đáp án đúng: ${w.meaning}`)).toBeInTheDocument()
    })
    expect(screen.getAllByText(/^Bạn đã chọn: /)).toHaveLength(4)
  })

  it('bấm "Làm lại 4 từ này" hỏi lại đúng những từ vừa sai, không hỏi lại từ đã đúng', async () => {
    dataMock = { decks, words, patchWordLocal, updateWord, logReview }
    const user = userEvent.setup()
    await startQuiz(user)
    // Câu đầu trả lời đúng, các câu sau trả lời sai → chỉ 3 từ vào danh sách cần xem lại.
    const first = currentWord()
    const firstWant = meaningOf(first)
    await user.click(getOptions().find((o) => o.textContent.includes(firstWant)))
    await user.click(screen.getByRole('button', { name: NEXT_NAME }))
    await answerAll(user, { correct: false })

    expect(screen.getByRole('heading', { name: '3 từ cần xem lại' })).toBeInTheDocument()
    expect(screen.queryByText(`Đáp án đúng: ${firstWant}`)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Làm lại 3 từ này' }))
    expect(screen.getByText('Câu 1 / 3')).toBeInTheDocument()
    // Dù chỉ hỏi 3 từ, mỗi câu vẫn có đủ 4 lựa chọn (đáp án nhiễu lấy từ toàn bộ bộ từ).
    expect(getOptions()).toHaveLength(4)
    expect(currentWord()).not.toBe(first)
  })

  it('đúng hết thì không hiện danh sách cần xem lại', async () => {
    dataMock = { decks, words, patchWordLocal, updateWord, logReview }
    const user = userEvent.setup()
    await startQuiz(user)
    await answerAll(user, { correct: true })

    expect(screen.getByText('4/4')).toBeInTheDocument()
    expect(screen.queryByText(/cần xem lại/)).not.toBeInTheDocument()
    expect(screen.queryByText(/^Đáp án đúng: /)).not.toBeInTheDocument()
  })

  it('hiển thị tiếng Anh khi đổi ngôn ngữ', async () => {
    await i18n.changeLanguage('en')
    dataMock = { decks, words, patchWordLocal, updateWord, logReview }
    const user = userEvent.setup()
    render(<QuizPanel />)
    expect(screen.getByText('Number of questions')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '5 questions' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByText('Question 1 of 4')).toBeInTheDocument()
    // Câu có thẻ lồng (<Kbd>) vẫn ra đủ chữ + phím.
    expect(screen.getByText(/choose an answer/).textContent).toBe(
      'Shortcuts: 1–4 choose an answer · Enter next question',
    )
    expect(resultMessage(100)).toMatch(/perfect score/)
  })
})

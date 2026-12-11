import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from '../i18n'
import TensesPanel from './TensesPanel'

const speakWord = vi.fn()
vi.mock('../lib/dictionary', () => ({ speakWord: (...args) => speakWord(...args) }))

const words = [
  { id: 'w1', word: 'apple', meaning: 'quả táo' },
  { id: 'w2', word: 'banana', meaning: 'quả chuối' },
]
let dataMock = { words }
vi.mock('../contexts/useData', () => ({ useData: () => dataMock }))

async function goToView(user, label) {
  await user.click(screen.getByRole('tab', { name: new RegExp(label) }))
}

// 4 nút đáp án nằm trong 1 nhóm có nhãn — tách khỏi các nút khác trên màn (câu tiếp...).
function getOptions() {
  return within(screen.getByRole('group', { name: 'Các lựa chọn trả lời' })).getAllByRole('button')
}

// 3 câu ví dụ (khẳng định/phủ định/nghi vấn) của thì "Hiện tại đơn" đều theo khung
// `… learn the word "X" every day` — xem lib/tenses.js.
function getExampleSentences(details, wordPattern) {
  return within(details).getAllByText(new RegExp(`learn the word "(${wordPattern})" every day`))
}

describe('TensesPanel — Bảng 12 thì', () => {
  it('mặc định mở mục "Bảng 12 thì", liệt kê đủ 3 nhóm và đủ 12 thì', () => {
    dataMock = { words }
    render(<TensesPanel />)
    expect(screen.getByRole('tab', { name: /Bảng 12 thì/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Hiện tại')).toBeInTheDocument()
    expect(screen.getByText('Quá khứ')).toBeInTheDocument()
    expect(screen.getByText('Tương lai')).toBeInTheDocument()
    expect(screen.getByText('Hiện tại đơn')).toBeInTheDocument()
    expect(screen.getByText('Tương lai hoàn thành tiếp diễn')).toBeInTheDocument()
  })

  it('mở 1 thẻ thì: ví dụ chứa đúng 1 từ trong bộ từ vựng của người dùng', () => {
    dataMock = { words }
    render(<TensesPanel />)
    const details = screen.getByText('Hiện tại đơn').closest('details')
    expect(getExampleSentences(details, 'apple|banana')).toHaveLength(3)
  })

  it('bấm "Từ khác" đổi sang từ ví dụ khác (không panic, ví dụ vẫn chứa 1 từ hợp lệ)', async () => {
    dataMock = { words }
    const user = userEvent.setup()
    render(<TensesPanel />)
    const details = screen.getByText('Hiện tại đơn').closest('details')
    const shuffleBtn = within(details).getByRole('button', { name: 'Đổi sang từ ví dụ khác' })
    await user.click(shuffleBtn)
    expect(getExampleSentences(details, 'apple|banana')).toHaveLength(3)
  })

  it('bấm nút loa cạnh từ ví dụ gọi speakWord đúng từ đang hiển thị', async () => {
    dataMock = { words: [{ id: 'w1', word: 'apple', meaning: 'quả táo' }] }
    const user = userEvent.setup()
    render(<TensesPanel />)
    const details = screen.getByText('Hiện tại đơn').closest('details')
    await user.click(within(details).getByRole('button', { name: 'Nghe phát âm apple' }))
    expect(speakWord).toHaveBeenCalledWith('apple')
  })

  it('không có từ vựng nào: vẫn hiện được ví dụ bằng từ dự phòng, không panic', () => {
    dataMock = { words: [] }
    render(<TensesPanel />)
    const details = screen.getByText('Hiện tại đơn').closest('details')
    expect(getExampleSentences(details, '\\w+')).toHaveLength(3)
  })
})

describe('TensesPanel — Luyện tập', () => {
  it('màn thiết lập có đủ bộ lọc phạm vi + số câu, bắt đầu vào đúng số câu đã chọn', async () => {
    dataMock = { words }
    const user = userEvent.setup()
    render(<TensesPanel />)
    await goToView(user, 'Luyện tập')
    await user.click(screen.getByRole('button', { name: '5 câu' }))
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
    expect(screen.getByText('Câu 1 / 5')).toBeInTheDocument()
  })

  it('lọc phạm vi "Hiện tại": mọi câu hỏi chỉ có 4 lựa chọn hợp lệ, không lựa chọn nào trùng nhau', async () => {
    dataMock = { words }
    const user = userEvent.setup()
    render(<TensesPanel />)
    await goToView(user, 'Luyện tập')
    await user.click(screen.getByRole('button', { name: 'Hiện tại' }))
    await user.click(screen.getByRole('button', { name: '8 câu' }))
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
    const options = getOptions()
    expect(options).toHaveLength(4)
    expect(new Set(options.map((o) => o.textContent)).size).toBe(4)
  })

  it('chọn 1 đáp án: đáp án đúng luôn được tô "correct", có nút sang câu tiếp', async () => {
    dataMock = { words }
    const user = userEvent.setup()
    render(<TensesPanel />)
    await goToView(user, 'Luyện tập')
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
    const options = getOptions()
    await user.click(options[0])
    // Đúng 1 đáp án được đánh dấu đúng (bằng chữ cho trình đọc màn hình + icon, không chỉ bằng màu).
    const after = getOptions()
    const correct = after.filter((b) => /— đáp án đúng$/.test(b.textContent))
    expect(correct).toHaveLength(1)
    expect(correct[0].querySelector('svg')).not.toBeNull()
    const wrong = after.filter((b) => /— bạn đã chọn, không đúng$/.test(b.textContent))
    if (correct[0] !== after[0]) {
      expect(wrong).toEqual([after[0]])
      expect(after[0].querySelector('svg')).not.toBeNull()
    } else {
      expect(wrong).toHaveLength(0)
    }
    after.forEach((b) => expect(b).toBeDisabled())
    expect(screen.getByRole('button', { name: /Câu tiếp →|Xem kết quả/ })).toBeInTheDocument()
  })

  it('làm hết toàn bộ câu hỏi → hiện màn kết quả có điểm số và % đúng', async () => {
    dataMock = { words }
    const user = userEvent.setup()
    render(<TensesPanel />)
    await goToView(user, 'Luyện tập')
    await user.click(screen.getByRole('button', { name: '5 câu' }))
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
    for (let i = 0; i < 12; i++) {
      const nextBtn = screen.queryByRole('button', { name: /Câu tiếp →|Xem kết quả/ })
      if (!nextBtn) {
        await user.click(getOptions()[0])
      } else {
        await user.click(nextBtn)
      }
      if (screen.queryByText('Kết quả')) break
    }
    expect(screen.getByText('Kết quả')).toBeInTheDocument()
    expect(screen.getByText(/% chính xác/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Làm lại' })).toBeInTheDocument()
  })
})

describe('TensesPanel — tiếng Anh', () => {
  it('hiển thị tiếng Anh khi đổi ngôn ngữ: tên thì, cách dùng, không lặp 2 lần cùng một tên', async () => {
    await i18n.changeLanguage('en')
    dataMock = { words }
    render(<TensesPanel />)
    expect(screen.getByRole('tab', { name: /Tense chart/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Present' })).toBeInTheDocument()
    // Tên tiếng Anh chỉ hiện 1 lần (ở tiếng Việt nó đứng cạnh tên Việt).
    expect(screen.getAllByText('Present Perfect')).toHaveLength(1)
    const details = screen.getByText('Present Perfect').closest('details')
    expect(within(details).getByText('Usage')).toBeInTheDocument()
    expect(within(details).getByText('Life experiences.')).toBeInTheDocument()
    expect(screen.getByText('already (in the past)')).toBeInTheDocument()
    expect(screen.queryByText('Hiện tại đơn')).not.toBeInTheDocument()
  })

  it('luyện tập tiếng Anh: số câu có số nhiều, lựa chọn là tên thì tiếng Anh', async () => {
    await i18n.changeLanguage('en')
    dataMock = { words }
    const user = userEvent.setup()
    render(<TensesPanel />)
    await goToView(user, 'Practice')
    await user.click(screen.getByRole('button', { name: '5 questions' }))
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByText('Question 1 of 5')).toBeInTheDocument()
    expect(screen.getByText('Which tense is this sentence in?')).toBeInTheDocument()
    const options = within(screen.getByRole('group', { name: 'Answer options' })).getAllByRole('button')
    expect(options).toHaveLength(4)
    // Tên mà trình đọc màn hình đọc ra — KHÔNG gồm số phím tắt (số đó aria-hidden, chỉ để nhìn).
    // Tên thì theo kiểu Anh-Anh: Present Simple / Past Continuous… (không phải Simple Present kiểu Mỹ).
    options.forEach((o) => expect(o).toHaveAccessibleName(/^(Present |Past |Future )/))
  })
})

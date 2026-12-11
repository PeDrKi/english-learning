import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MatchPanel from './MatchPanel'

const patchWordLocal = vi.fn()
const updateWord = vi.fn()
const logReview = vi.fn()
const toast = vi.fn()

const decks = [{ id: 'd1', name: 'Deck A', color: '#111' }]
const word = (id, w, meaning, over = {}) => ({
  id,
  word: w,
  meaning,
  meaning_en: '',
  deck_id: 'd1',
  tags: [],
  quiz_correct: 0,
  quiz_wrong: 0,
  ...over,
})
const WORDS = [word('w1', 'apple', 'quả táo', { meaning_en: 'a round fruit' }), word('w2', 'cat', 'con mèo')]

let dataMock
vi.mock('../contexts/useData', () => ({ useData: () => dataMock }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

const tile = (name) => screen.getByRole('button', { name })

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  dataMock = { decks, chapters: [], words: WORDS, patchWordLocal, updateWord, logReview }
})

async function startGame(user) {
  render(<MatchPanel />)
  await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
}

describe('MatchPanel', () => {
  it('màn chọn: số cặp 6–30, hai kiểu ghép, ba nguồn từ; báo số từ phù hợp', () => {
    render(<MatchPanel />)
    for (const n of [6, 12, 18, 24, 30]) expect(screen.getByRole('button', { name: `${n} cặp` })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Từ – nghĩa tiếng Việt' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Từ – nghĩa tiếng Anh' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Từ hay quên' })).toBeInTheDocument()
    expect(screen.getByText(/2 từ phù hợp với lựa chọn này/)).toBeInTheDocument()
  })

  it('ít từ hơn số cặp đã chọn → báo và chơi với số từ hiện có (mỗi từ 2 thẻ)', async () => {
    const user = userEvent.setup()
    await startGame(user)
    expect(toast).toHaveBeenCalledWith('Chỉ có 2 từ phù hợp — chơi 2 cặp.', 'info')
    expect(screen.getAllByRole('button', { name: /^(Từ|Nghĩa): / })).toHaveLength(4)
  })

  it('ghép đúng ngay lần đầu: thẻ biến mất, ghi 1 lượt "match" điểm Tốt, tăng quiz_correct, KHÔNG đụng lịch ôn', async () => {
    const user = userEvent.setup()
    await startGame(user)
    await user.click(tile('Từ: apple'))
    expect(tile('Từ: apple')).toHaveAttribute('aria-pressed', 'true')
    await user.click(tile('Nghĩa: quả táo'))
    expect(logReview).toHaveBeenCalledWith('w1', 2, 'recognition', 'match', {
      answerMs: expect.any(Number),
      wrongAnswer: undefined,
    })
    expect(updateWord).toHaveBeenCalledWith('w1', { quiz_correct: 1 })
    // Chỉ bộ đếm quiz — không có trường lịch ôn (due_at, stability…).
    for (const [, patch] of updateWord.mock.calls) expect(Object.keys(patch)).toEqual(['quiz_correct'])
    expect(screen.getByText('Còn 1 cặp')).toBeInTheDocument()
  })

  it('ghép sai: tính 1 lỗi, ghi đáp án sai; ghép đúng sau đó thì điểm Quên; hết thẻ → kết quả + sao', async () => {
    const user = userEvent.setup()
    await startGame(user)
    await user.click(tile('Từ: apple'))
    await user.click(tile('Nghĩa: con mèo'))
    expect(screen.getByText('1 lỗi')).toBeInTheDocument()
    expect(updateWord).toHaveBeenCalledWith('w1', { quiz_wrong: 1 })
    await waitFor(() => expect(tile('Từ: apple')).toHaveAttribute('aria-pressed', 'false'))
    // Chờ hết hiệu ứng rung rồi mới chọn lại được.
    await new Promise((r) => setTimeout(r, 700))
    await user.click(tile('Nghĩa: quả táo'))
    await user.click(tile('Từ: apple'))
    expect(logReview).toHaveBeenCalledWith('w1', 0, 'recognition', 'match', {
      answerMs: expect.any(Number),
      wrongAnswer: 'con mèo',
    })
    await user.click(tile('Từ: cat'))
    await user.click(tile('Nghĩa: con mèo'))
    expect(await screen.findByText('Hoàn thành!')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Đạt 2/3 sao' })).toBeInTheDocument()
    expect(screen.getByText('Kỷ lục mới!')).toBeInTheDocument()
    expect(screen.getByText('Nghĩa đúng: quả táo')).toBeInTheDocument()
    expect(screen.getByText('Bạn đã ghép với: con mèo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chơi lại các từ sai' })).toBeInTheDocument()
  })

  it('chọn 2 thẻ cùng loại chỉ là đổi lựa chọn, không tính lỗi', async () => {
    const user = userEvent.setup()
    await startGame(user)
    await user.click(tile('Từ: apple'))
    await user.click(tile('Từ: cat'))
    expect(tile('Từ: cat')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('0 lỗi')).toBeInTheDocument()
  })

  it('kiểu nghĩa tiếng Anh: chỉ dùng từ có nghĩa tiếng Anh; quá ít thì báo rõ', async () => {
    const user = userEvent.setup()
    render(<MatchPanel />)
    await user.click(screen.getByRole('button', { name: 'Từ – nghĩa tiếng Anh' }))
    expect(screen.getByText(/1 từ phù hợp với lựa chọn này/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('Chỉ có 1 từ có nghĩa tiếng Anh'), 'error')

    dataMock = { ...dataMock, words: [...WORDS, word('w3', 'dog', 'con chó', { meaning_en: 'a pet that barks' })] }
    // vẽ lại với dữ liệu mới
    await user.click(screen.getByRole('button', { name: 'Từ – nghĩa tiếng Việt' }))
    await user.click(screen.getByRole('button', { name: 'Từ – nghĩa tiếng Anh' }))
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
    expect(screen.getByRole('button', { name: 'Nghĩa: a pet that barks' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Từ: cat' })).not.toBeInTheDocument()
  })

  it('chưa đủ 2 từ → màn trống mời thêm từ', () => {
    dataMock = { ...dataMock, words: WORDS.slice(0, 1) }
    render(<MatchPanel />)
    expect(screen.getByText('Chưa đủ từ để ghép')).toBeInTheDocument()
  })
})

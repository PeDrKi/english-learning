import { Profiler } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { dateKey } from '../lib/stats'
import StudyPanel from './StudyPanel'
import { HARD_TAG } from '../lib/tags'
import i18n from '../i18n'

const NOW = Date.now()
const PAST = new Date(NOW - 60 * 60 * 1000).toISOString()
const FUTURE = new Date(NOW + 60 * 60 * 1000).toISOString()

const decks = [{ id: 'd1', name: 'Deck A', color: '#111', group_id: null }]
// w1: đến hạn cả 2 chiều, đã học chiều nhận diện >=1 lần (repetitions>0) nên chiều sản sinh
// cũng được đưa vào hàng đợi — dùng để test lật thẻ + chấm điểm.
const words = [
  {
    id: 'w1',
    word: 'apple',
    meaning: 'quả táo',
    example: '',
    ipa: '',
    tags: [],
    deck_id: 'd1',
    user_id: 'u1',
    created_at: PAST,
    repetitions: 1,
    due_at: PAST,
    ease_factor: 2.5,
    interval_days: 1,
    last_reviewed_at: null,
    repetitions_rev: 0,
    due_at_rev: FUTURE,
    ease_factor_rev: 2.5,
    interval_days_rev: 0,
    last_reviewed_at_rev: null,
    quiz_correct: 0,
    quiz_wrong: 0,
  },
]

const patchWordLocal = vi.fn()
const updateWord = vi.fn().mockResolvedValue({ ok: true })
const logReview = vi.fn()
const deckName = () => 'Deck A'

function mockUseData(overrides = {}) {
  return {
    decks,
    words,
    reviewLog: [], // từng lượt ôn của HÔM NAY (giới hạn thẻ mỗi ngày)
    reviewDays: [], // số lượt theo ngày (chuỗi ngày học) — máy chủ gộp sẵn

    patchWordLocal,
    updateWord,
    logReview,
    deckName,
    ...overrides,
  }
}

let dataMock = mockUseData()
const speakWord = vi.fn()
vi.mock('../lib/dictionary', () => ({ speakWord: (...a) => speakWord(...a) }))
vi.mock('../contexts/useData', () => ({ useData: () => dataMock }))
vi.mock('../contexts/useGroups', () => ({
  useGroups: () => ({ roleByGroupId: new Map(), isSystemAdmin: false }),
}))
let settingsMock = { newCardsPerDay: 20 }
vi.mock('../contexts/useSettings', () => ({
  useSettings: () => ({ settings: settingsMock }),
}))

// n thẻ đang ôn (đã học >= 1 lần), đến hạn ở chiều Anh→Việt; thẻ số nhỏ quá hạn lâu hơn.
const dueWords = (n) =>
  Array.from({ length: n }, (_, i) => ({
    ...words[0],
    id: `w${i + 1}`,
    word: `word${i + 1}`,
    meaning: `nghĩa ${i + 1}`,
    due_at: new Date(NOW - (n - i) * 24 * 60 * 60 * 1000).toISOString(),
  }))

// Chấm 1 thẻ như người dùng thật: bấm "Xem đáp án" trước (nếu thẻ chưa lật) rồi mới bấm mức chấm.
// Tên nút chấm bắt đầu bằng nhãn ("Tốt 6 ngày") — neo đầu chuỗi để không khớp nhầm chính thẻ
// flashcard (role=group, nhãn mô tả mặt thẻ đang hiện).
async function grade(user, label) {
  const reveal = screen.queryByRole('button', { name: 'Xem đáp án' })
  if (reveal) await user.click(reveal)
  await user.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }))
}

describe('StudyPanel', () => {
  it('đang tải dở danh sách từ: nói rõ tiến độ, chưa dựng phiên (tránh chọn nhầm từ đến hạn)', () => {
    dataMock = mockUseData({ wordsLoading: true })
    render(<StudyPanel />)
    expect(screen.getByText('Đang tải từ vựng của bạn…')).toBeInTheDocument()
    expect(screen.getByText(/Đã tải 1 từ/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Xem đáp án/ })).not.toBeInTheDocument()
  })

  it('từ đã quên quá nhiều lần: hiện lời nhắc sửa thẻ, bấm vào mở form sửa đúng từ đó', async () => {
    const onEditWord = vi.fn()
    dataMock = mockUseData({ words: [{ ...words[0], lapses: 6 }] })
    const user = userEvent.setup()
    render(<StudyPanel onEditWord={onEditWord} />)

    // Chưa lật thẻ: không có lời nhắc — để nó không đẩy nút "Xem đáp án" ra khỏi màn hình.
    expect(screen.queryByText(/Bạn đã quên từ này 6 lần/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Xem đáp án/ }))
    expect(screen.getByText(/Bạn đã quên từ này 6 lần/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sửa thẻ này' }))
    expect(onEditWord).toHaveBeenCalledWith(expect.objectContaining({ id: words[0].id }))
  })

  it('mặt sau thẻ hiện đủ câu hỏi (nghĩa ở Việt→Anh, từ ở Anh→Việt), không chỉ nằm ở nhãn góc bị cắt', async () => {
    dataMock = mockUseData({ words: [{ ...words[0] }] })
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    await user.click(screen.getByRole('button', { name: /Xem đáp án/ }))
    const prompt = container.querySelector('.fc-back .fc-back-prompt')
    expect([words[0].word, words[0].meaning]).toContain(prompt.textContent)
    container.querySelectorAll('.fc-back .fc-deck-tag').forEach((tag) => {
      expect(tag.textContent).not.toBe(prompt.textContent)
    })
  })

  it('chấm "Quên" cộng số lần quên; chạm ngưỡng thì tự gắn nhãn "khó nhớ" đúng một lần', async () => {
    dataMock = mockUseData({ words: [{ ...words[0], lapses: 4, tags: [] }] })
    const user = userEvent.setup()
    render(<StudyPanel />)
    await user.click(screen.getByRole('button', { name: /Xem đáp án/ }))
    await user.click(screen.getByRole('button', { name: /^Quên/ }))
    // Lần quên thứ 5: mới đếm, chưa gắn nhãn.
    expect(updateWord.mock.calls.at(-1)[1]).toMatchObject({ lapses: 5 })
    expect(updateWord.mock.calls.at(-1)[1].tags).toBeUndefined()

    updateWord.mockClear()
    dataMock = mockUseData({ words: [{ ...words[0], lapses: 5, tags: [] }] })
    const { unmount } = render(<StudyPanel />)
    await user.click(screen.getAllByRole('button', { name: /Xem đáp án/ }).at(-1))
    await user.click(screen.getAllByRole('button', { name: /^Quên/ }).at(-1))
    expect(updateWord.mock.calls.at(-1)[1]).toMatchObject({ lapses: 6, tags: ['khó nhớ'] })
    unmount()
  })

  it('hiện thông báo trống khi chưa có từ nào', () => {
    dataMock = mockUseData({ words: [] })
    render(<StudyPanel />)
    expect(screen.getByText('Chưa có từ nào')).toBeInTheDocument()
  })

  it('hiện mặt trước của thẻ với đúng từ, thẻ chưa lật (chưa có class "flipped")', () => {
    dataMock = mockUseData()
    const { container } = render(<StudyPanel />)
    const front = container.querySelector('.fc-front')
    expect(front).toHaveTextContent('apple')
    expect(container.querySelector('.flashcard')).not.toHaveClass('flipped')
  })

  it('bấm vào flashcard sẽ lật thẻ (thêm class "flipped")', async () => {
    dataMock = mockUseData()
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    await user.click(container.querySelector('.flashcard'))
    expect(container.querySelector('.flashcard')).toHaveClass('flipped')
  })

  it('flashcard bấm được bằng bàn phím: tab tới rồi bấm phím Cách/Enter cũng lật thẻ', async () => {
    // Trợ năng tiếp cận: thẻ KHÔNG còn là role="button" (nó chứa nút loa/nút cờ bên trong —
    // xem chú thích ở StudyPanel.jsx), nhưng phím Cách/Enter vẫn phải lật thẻ dù focus đang ở
    // nút "Xem đáp án" hay bất cứ đâu ngoài ô nhập — người dùng bàn phím không mất đường nào.
    dataMock = mockUseData()
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    const card = container.querySelector('.flashcard')
    expect(card).toHaveAttribute('role', 'group')
    expect(card).toHaveAccessibleName(/.+/)
    expect(card.querySelector('[role="button"], button')).toBeTruthy() // nút bên trong vẫn tới được
    screen.getByRole('button', { name: /Xem đáp án/ }).focus()
    await user.keyboard(' ')
    expect(card).toHaveClass('flipped')
    await user.keyboard(' ')
    expect(card).not.toHaveClass('flipped')
    await user.keyboard('{Enter}')
    expect(card).toHaveClass('flipped')
  })

  it('chấm điểm gọi patchWordLocal + updateWord + logReview đúng chiều đang học', async () => {
    dataMock = mockUseData()
    const user = userEvent.setup()
    render(<StudyPanel />)
    await grade(user, 'Tốt')
    expect(patchWordLocal).toHaveBeenCalledWith('w1', expect.objectContaining({ repetitions: expect.any(Number) }))
    expect(updateWord).toHaveBeenCalledWith('w1', expect.any(Object))
    expect(logReview).toHaveBeenCalledWith('w1', 2, 'recognition', 'study', { answerMs: expect.any(Number) })
  })

  it('không phải trưởng nhóm/chủ sở hữu thì KHÔNG thấy nút gắn cờ khó nhớ trên từ dùng chung', () => {
    dataMock = mockUseData({
      decks: [{ id: 'd1', name: 'Deck chung', color: '#111', group_id: 'g1' }],
      words: [{ ...words[0], deck_id: 'd1', user_id: 'other' }],
    })
    render(<StudyPanel />)
    expect(screen.queryByLabelText(/Đánh dấu "apple" là khó nhớ/)).not.toBeInTheDocument()
  })

  it('sau khi chấm hết hàng đợi (chỉ 1 thẻ) hiện màn "Hoàn thành phiên học" với đúng số lượt và mức đã chấm', async () => {
    dataMock = mockUseData()
    const user = userEvent.setup()
    render(<StudyPanel />)
    await grade(user, 'Tốt')
    expect(screen.getByText('Hoàn thành phiên học!')).toBeInTheDocument()
    expect(screen.getByText('Đã ôn 1 lượt')).toBeInTheDocument()
    expect(screen.getByText('Tốt · 1')).toBeInTheDocument()
    expect(screen.queryByText('Quên · 1')).not.toBeInTheDocument()
  })

  it('bấm "Xem thống kê" ở màn hoàn thành gọi onSelectTab("stats")', async () => {
    dataMock = mockUseData()
    const onSelectTab = vi.fn()
    const user = userEvent.setup()
    render(<StudyPanel onSelectTab={onSelectTab} />)
    await grade(user, 'Tốt')
    await user.click(screen.getByRole('button', { name: /Xem thống kê/ }))
    expect(onSelectTab).toHaveBeenCalledWith('stats')
  })

  it('phím mũi tên trái/phải chấm điểm Quên/Tốt khi thẻ đã lật', async () => {
    dataMock = mockUseData()
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    const card = container.querySelector('.flashcard')
    card.focus()
    await user.keyboard(' ') // lật thẻ trước — mũi tên chỉ có tác dụng khi đã lật
    expect(card).toHaveClass('flipped')
    await user.keyboard('{ArrowRight}')
    expect(logReview).toHaveBeenCalledWith('w1', 2, 'recognition', 'study', { answerMs: expect.any(Number) }) // SWIPE_GOOD_Q = 2 ("Tốt")
  })

  it('chấm "Quên" bằng bàn phím: thẻ quay lại là thẻ MỚI (chưa lật) và focus vẫn nằm trên thẻ', async () => {
    dataMock = mockUseData()
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    const first = container.querySelector('.flashcard')
    screen.getByRole('button', { name: /Xem đáp án/ }).focus()
    await user.keyboard(' ')
    await user.keyboard('{ArrowLeft}') // Quên → cùng từ quay lại hàng đợi
    const next = await vi.waitFor(() => {
      const el = container.querySelector('.flashcard')
      expect(el).not.toBe(first) // khối thẻ được dựng lại cho thẻ kế
      return el
    })
    expect(next).not.toHaveClass('flipped')
    // Focus trở về nút "Xem đáp án" của thẻ mới, không văng về <body> sau mỗi lần chấm.
    expect(screen.getByRole('button', { name: /Xem đáp án/ })).toHaveFocus()
  })

  it('phím mũi tên trái chấm "Quên"', async () => {
    dataMock = mockUseData()
    logReview.mockClear()
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    const card = container.querySelector('.flashcard')
    card.focus()
    await user.keyboard(' ')
    await user.keyboard('{ArrowLeft}')
    expect(logReview).toHaveBeenCalledWith('w1', 0, 'recognition', 'study', { answerMs: expect.any(Number) }) // SWIPE_AGAIN_Q = 0 ("Quên")
  })

  it('phím R phát âm từ đang học', async () => {
    dataMock = mockUseData()
    speakWord.mockClear()
    const user = userEvent.setup()
    render(<StudyPanel />)
    await user.keyboard('r')
    expect(speakWord).toHaveBeenCalledTimes(1)
    expect(speakWord.mock.calls[0][0]).toBe('apple')
  })

  it('Enter khi focus đang ở một NÚT khác (Bộ lọc) kích hoạt nút đó, không lật thẻ', async () => {
    dataMock = mockUseData()
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    screen.getByRole('button', { name: /Bộ lọc/ }).focus()
    await user.keyboard('{Enter}')
    expect(container.querySelector('.flashcard')).not.toHaveClass('flipped')
    expect(screen.getByRole('button', { name: /Bộ lọc/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('phím số trên bàn phím số (numpad) cũng chấm điểm', async () => {
    dataMock = mockUseData()
    logReview.mockClear()
    const user = userEvent.setup()
    render(<StudyPanel />)
    await user.keyboard(' ')
    await user.keyboard('[Numpad3]')
    expect(logReview).toHaveBeenCalledWith('w1', 2, 'recognition', 'study', { answerMs: expect.any(Number) })
  })

  it('phím H đánh dấu/bỏ đánh dấu "khó nhớ" cho thẻ đang xem', async () => {
    dataMock = mockUseData()
    patchWordLocal.mockClear()
    const user = userEvent.setup()
    render(<StudyPanel />)
    await user.keyboard('h')
    expect(patchWordLocal).toHaveBeenCalledWith('w1', { tags: [HARD_TAG] })
  })

  it('vuốt thẻ đã lật qua ngưỡng bên phải sẽ chấm điểm "Tốt" (SWIPE_GOOD_Q)', async () => {
    vi.useFakeTimers()
    try {
      dataMock = mockUseData()
      logReview.mockClear()
      const { container } = render(<StudyPanel />)
      const card = container.querySelector('.flashcard')
      act(() => {
        fireEvent.click(card) // lật thẻ
      })
      expect(card).toHaveClass('flipped')
      // pointerDown/pointerUp đổi state (dragging) nên cần act() riêng để flush trước khi handler
      // kế tiếp đọc — pointerMove thì KHÔNG đổi state nào cả (xem test riêng bên dưới xác nhận
      // đúng điều này), act() ở đây chỉ để nhất quán, không bắt buộc.
      act(() => {
        fireEvent.pointerDown(card, { pointerId: 1, clientX: 0 })
      })
      act(() => {
        fireEvent.pointerMove(card, { pointerId: 1, clientX: 150 })
      })
      act(() => {
        fireEvent.pointerUp(card, { pointerId: 1, clientX: 150 })
      })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300)
      })
      expect(logReview).toHaveBeenCalledWith('w1', 2, 'recognition', 'study', { answerMs: expect.any(Number) })
    } finally {
      vi.useRealTimers()
    }
  })

  it('kéo thẻ (pointermove liên tục) KHÔNG kích hoạt thêm re-render nào — chỉ ghi thẳng vào DOM', () => {
    // Đây là bài test cho phần tối ưu hiệu năng: pointermove có thể bắn ra hàng chục lần/giây khi
    // kéo tay; nếu mỗi lần đều setState (như bản trước khi tối ưu) thì StudyPanel — cùng thanh lọc,
    // progress bar, các nút chấm điểm... — sẽ re-render theo từng khung hình kéo. Dùng
    // React.Profiler để đếm số lần StudyPanel THỰC SỰ render, xác nhận: lật thẻ + pointerdown/up
    // (đổi state "dragging"/"flipped", được phép) có tăng số lần render, nhưng nhiều lần
    // pointermove liên tiếp thì KHÔNG — trong khi transform trên DOM vẫn đổi đúng theo từng lần
    // kéo (ghi trực tiếp qua ref, không đợi qua 1 vòng render nào).
    dataMock = mockUseData()
    let renderCount = 0
    const { container } = render(
      <Profiler
        id="sp-test"
        onRender={() => {
          renderCount += 1
        }}
      >
        <StudyPanel />
      </Profiler>,
    )
    const card = container.querySelector('.flashcard')
    fireEvent.click(card) // lật thẻ — đổi state, được phép render
    fireEvent.pointerDown(card, { pointerId: 1, clientX: 0 }) // đổi "dragging" — được phép render
    const renderCountAfterDown = renderCount
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 20 })
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 40 })
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 60 })
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 80 })
    expect(renderCount).toBe(renderCountAfterDown) // 4 lần pointermove không thêm render nào
    expect(card.style.transform).toContain('translateX(80px)') // nhưng DOM vẫn cập nhật đúng
  })

  it('vuốt chưa đủ ngưỡng thì KHÔNG chấm điểm gì cả', async () => {
    dataMock = mockUseData()
    logReview.mockClear()
    const { container } = render(<StudyPanel />)
    const card = container.querySelector('.flashcard')
    act(() => {
      fireEvent.click(card)
    })
    act(() => {
      fireEvent.pointerDown(card, { pointerId: 1, clientX: 0 })
    })
    act(() => {
      fireEvent.pointerMove(card, { pointerId: 1, clientX: 30 })
    })
    act(() => {
      fireEvent.pointerUp(card, { pointerId: 1, clientX: 30 })
    })
    expect(logReview).not.toHaveBeenCalled()
  })

  // ---- Học tranh thủ: phiên ngắn, mục tiêu ngày, giới hạn ôn lại, thẻ "Quên" quay lại ----

  it('mỗi phiên chỉ gồm sessionSize thẻ; học xong hiện nút "Học thêm" và bấm vào sẽ mở phiên kế tiếp', async () => {
    settingsMock = { newCardsPerDay: 20, sessionSize: 5, dailyGoal: 20, reviewsPerDay: 100 }
    dataMock = mockUseData({ words: dueWords(8) })
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    expect(screen.getByText(/Thẻ 1\/5/)).toBeInTheDocument()
    const progress = screen.getByRole('progressbar', { name: 'Tiến độ phiên học' })
    expect(progress).toHaveAttribute('aria-valuenow', '0')
    expect(progress).toHaveAttribute('aria-valuemax', '5')

    for (let i = 0; i < 5; i++) await grade(user, 'Tốt')
    expect(screen.getByText('Hoàn thành phiên học!')).toBeInTheDocument()
    expect(screen.getByText('Đã ôn 5 lượt')).toBeInTheDocument()

    // Ở app thật, 5 thẻ vừa chấm đã được dời lịch (hết đến hạn) — mock ở đây không tự cập nhật
    // `words`, nên mô phỏng bằng cách chỉ để lại 3 thẻ chưa học.
    dataMock = mockUseData({ words: dueWords(8).slice(5) })
    await user.click(screen.getByRole('button', { name: /Học thêm 3 thẻ/ }))
    expect(container.querySelector('.fc-front')).toBeInTheDocument()
    expect(screen.getByText(/Thẻ 1\/3/)).toBeInTheDocument()
    settingsMock = { newCardsPerDay: 20 }
  })

  it('hết thẻ hôm nay thì màn hoàn thành KHÔNG có nút "Học thêm"', async () => {
    dataMock = mockUseData()
    const user = userEvent.setup()
    render(<StudyPanel />)
    await grade(user, 'Tốt')
    expect(screen.queryByRole('button', { name: /Học thêm/ })).not.toBeInTheDocument()
  })

  it('chấm "Quên" → thẻ quay lại trong cùng phiên (sau thẻ khác), chưa tính là xong; tối đa 2 lần', async () => {
    dataMock = mockUseData({ words: dueWords(2) })
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    const front = () => container.querySelector('.fc-front')
    expect(front()).toHaveTextContent('word1')

    await grade(user, 'Quên')
    expect(front()).toHaveTextContent('word2') // word1 xếp lại phía sau
    expect(screen.getByText(/Thẻ 1\/2/)).toBeInTheDocument() // chưa xong thẻ nào

    await grade(user, 'Tốt')
    expect(front()).toHaveTextContent('word1')
    expect(screen.getByText(/ôn lại thẻ vừa quên/)).toBeInTheDocument()

    await grade(user, 'Quên') // quay lại lần 2
    expect(front()).toHaveTextContent('word1')
    await grade(user, 'Quên') // hết lượt quay lại → kết thúc phiên
    expect(screen.getByText('Hoàn thành phiên học!')).toBeInTheDocument()
    expect(screen.getByText('Quên · 3')).toBeInTheDocument()
  })

  it('chưa lật thẻ chỉ có 1 nút "Xem đáp án"; lật rồi mới hiện 4 mức chấm', async () => {
    dataMock = mockUseData()
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    expect(container.querySelectorAll('.grade-btn')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Xem đáp án' }))
    expect(container.querySelector('.flashcard')).toHaveClass('flipped')
    expect(container.querySelectorAll('.grade-btn')).toHaveLength(4)
    expect(screen.queryByRole('button', { name: 'Xem đáp án' })).not.toBeInTheDocument()
  })

  it('bộ lọc thu gọn mặc định (mở tab là thấy thẻ ngay); bấm "Bộ lọc" mới hiện các ô chọn', async () => {
    dataMock = mockUseData()
    const user = userEvent.setup()
    render(<StudyPanel />)
    expect(screen.queryByLabelText('Chiều học')).not.toBeInTheDocument()
    const toggle = screen.getByRole('button', { name: /Bộ lọc/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)
    expect(screen.getByLabelText('Chiều học')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Chiều học'), 'recognition')
    expect(screen.getByRole('button', { name: /Bộ lọc \(1\)/ })).toBeInTheDocument()
  })

  it('đang học chỉ có MỘT thanh (tiến độ phiên) và MỘT dòng: vị trí thẻ + mục tiêu ngày + chuỗi', () => {
    settingsMock = { newCardsPerDay: 20, sessionSize: 10, dailyGoal: 4, reviewsPerDay: 100 }
    const today = new Date().toISOString()
    dataMock = mockUseData({
      reviewLog: [1, 2, 3].map((i) => ({ id: `l${i}`, word_id: 'khac', direction: 'recognition', reviewed_at: today })),
      // Chuỗi ngày học đọc từ số lượt theo ngày, không đếm lại từng dòng nhật ký.
      reviewDays: [{ day: dateKey(today), count: 3 }],
    })
    render(<StudyPanel />)
    expect(screen.getAllByRole('progressbar')).toHaveLength(1)
    expect(screen.getByRole('progressbar', { name: 'Tiến độ phiên học' })).toBeInTheDocument()
    expect(screen.getByText(/Thẻ 1\/1/)).toHaveTextContent('Thẻ 1/1 · 🎯 3/4 hôm nay · 🔥 1 ngày')
    settingsMock = { newCardsPerDay: 20 }
  })

  it('không có phiên đang chạy (hết thẻ) thì hiện thanh mục tiêu hôm nay và chuỗi ngày học', () => {
    settingsMock = { newCardsPerDay: 20, sessionSize: 10, dailyGoal: 4, reviewsPerDay: 100 }
    const today = new Date().toISOString()
    dataMock = mockUseData({
      words: [{ ...words[0], due_at: FUTURE }], // có từ nhưng chưa thẻ nào đến hạn
      reviewLog: [1, 2, 3].map((i) => ({ id: `l${i}`, word_id: 'khac', direction: 'recognition', reviewed_at: today })),
      reviewDays: [{ day: dateKey(today), count: 3 }],
    })
    render(<StudyPanel />)
    const goal = screen.getByRole('progressbar', { name: 'Mục tiêu hôm nay' })
    expect(goal).toHaveAttribute('aria-valuenow', '3')
    expect(goal).toHaveAttribute('aria-valuemax', '4')
    expect(goal).toHaveAttribute('aria-valuetext', '3 trên 4 lượt ôn')
    expect(screen.getByText(/Hôm nay · 3\/4/)).toBeInTheDocument()
    expect(screen.getByText('🔥 1 ngày')).toBeInTheDocument()
    settingsMock = { newCardsPerDay: 20 }
  })

  it('đã ôn đủ giới hạn ngày: báo "Hôm nay đủ rồi" thay vì dồn thẻ; bấm "Vẫn muốn học thêm" mới đưa thẻ còn lại vào', async () => {
    settingsMock = { newCardsPerDay: 20, sessionSize: 10, dailyGoal: 20, reviewsPerDay: 10 }
    const today = new Date().toISOString()
    dataMock = mockUseData({
      words: dueWords(4),
      // hôm nay đã ôn đủ 10 thẻ khác nhau
      reviewLog: Array.from({ length: 10 }, (_, i) => ({
        id: `l${i}`,
        word_id: `da-on-${i}`,
        direction: 'recognition',
        reviewed_at: today,
      })),
    })
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    expect(screen.getByText('Hôm nay đủ rồi!')).toBeInTheDocument()
    expect(screen.getByText(/4 thẻ còn lại được để dành/)).toBeInTheDocument()
    expect(container.querySelector('.flashcard')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Vẫn muốn học thêm' }))
    expect(container.querySelector('.fc-front')).toHaveTextContent('word1')
    settingsMock = { newCardsPerDay: 20 }
  })

  it('hiển thị tiếng Anh khi đổi ngôn ngữ', async () => {
    await i18n.changeLanguage('en')
    settingsMock = { newCardsPerDay: 20, sessionSize: 5, dailyGoal: 20, reviewsPerDay: 100 }
    dataMock = mockUseData({ words: dueWords(8) })
    const user = userEvent.setup()
    const { container } = render(<StudyPanel />)
    expect(screen.getByRole('heading', { name: 'Study' })).toBeInTheDocument()
    expect(screen.getByText('Short session · 5 cards left, about 1 min')).toBeInTheDocument()
    expect(screen.getByText(/Card 1\/5/)).toHaveTextContent('Card 1/5 · 🎯 0/20 today')
    expect(container.querySelector('.fc-hint')).toHaveTextContent('Tap to see the meaning')
    expect(container.querySelector('.fc-direction-tag')).toHaveTextContent('Word → Meaning')
    // Dòng phím tắt dùng <Trans> với <Kbd> lồng bên trong.
    expect(screen.getByText(/Shortcuts:/)).toHaveTextContent('Space flip card · 1–4 grade')

    await user.click(screen.getByRole('button', { name: 'Show answer' }))
    // Nhãn mức chấm + khoảng thời gian ôn (số nhiều: "N days").
    expect(screen.getByRole('button', { name: /^Again\s*10 min$/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Good\s*[2-9] days$/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Filters/ }))
    expect(screen.getByRole('option', { name: 'All topics' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Meaning → Word' })).toBeInTheDocument()

    for (let i = 0; i < 5; i++) {
      const reveal = screen.queryByRole('button', { name: 'Show answer' })
      if (reveal) await user.click(reveal)
      await user.click(screen.getByRole('button', { name: /^Good/ }))
    }
    expect(screen.getByText('Session complete!')).toBeInTheDocument()
    expect(screen.getByText('5 reviews done')).toBeInTheDocument()
    expect(screen.getByText('Good · 5')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Study 3 more cards (about 1 min)' })).toBeInTheDocument()
    settingsMock = { newCardsPerDay: 20 }
  })

  it('tiếng Anh: câu "để dành cho các ngày sau" ghép đúng số ít/số nhiều cho cả 2 vế', async () => {
    await i18n.changeLanguage('en')
    expect(i18n.t('study:limits.deferredBoth', { reviews: 1, news: 2 })).toBe(
      "Saved for the coming days: 1 review card and 2 new words (today's limit reached — adjust in ⚙️).",
    )
    await i18n.changeLanguage('vi')
    expect(i18n.t('study:limits.deferredBoth', { reviews: 1, news: 2 })).toBe(
      'Để dành cho các ngày sau: 1 thẻ ôn lại và 2 từ mới (đã đủ giới hạn hôm nay — chỉnh ở ⚙️).',
    )
    expect(i18n.t('study:limits.deferredNew', { news: 4 })).toBe(
      'Để dành cho các ngày sau: 4 từ mới (đã đủ giới hạn hôm nay — chỉnh ở ⚙️).',
    )
  })
})

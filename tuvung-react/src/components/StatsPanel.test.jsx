import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from '../i18n'
import { dateKey } from '../lib/stats'
import StatsPanel from './StatsPanel'

const toast = vi.fn()
const NOW = Date.now()
function daysAgoISO(n) {
  return new Date(NOW - n * 24 * 60 * 60 * 1000).toISOString()
}
// Chuỗi ngày học và biểu đồ hoạt động nhận SỐ LƯỢT THEO NGÀY (máy chủ gộp sẵn), không phải từng lượt.
const dayKey = (n) => dateKey(daysAgoISO(n))

const decks = [{ id: 'd1', name: 'Deck A', color: '#111' }]
const words = [
  {
    id: 'w1',
    word: 'apple',
    meaning: 'quả táo',
    deck_id: 'd1',
    repetitions: 1,
    interval_days: 25,
    study_count: 20,
    due_at: daysAgoISO(-1),
    repetitions_rev: 0,
    interval_days_rev: 0,
    due_at_rev: daysAgoISO(-1),
    quiz_correct: 3,
    quiz_wrong: 1,
  },
]

let dataMock = { decks, words, reviewDays: [], dueCount: 0 }
let authMock = { user: { id: 'u1' } }

vi.mock('../contexts/useData', () => ({ useData: () => dataMock }))
vi.mock('../hooks/useDueToday', () => ({ useDueToday: () => dataMock.dueCount }))
vi.mock('../contexts/useAuth', () => ({ useAuth: () => authMock }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

beforeEach(() => {
  toast.mockClear()
  localStorage.clear()
  authMock = { user: { id: 'u1' } }
})

// Số liệu của 1 ô thống kê, tìm theo nhãn hiển thị của ô đó.
const valueFor = (label) =>
  screen.getByText(label).closest('[data-slot="card"]').querySelector('[data-slot="stat-value"]').textContent

describe('StatsPanel', () => {
  it('chưa có từ nào: hiện thông báo trống với nút "+ Thêm từ"', async () => {
    dataMock = { decks, words: [], reviewDays: [], dueCount: 0 }
    const onSelectTab = vi.fn()
    render(<StatsPanel onSelectTab={onSelectTab} />)
    expect(screen.getByText('Chưa có dữ liệu')).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '+ Thêm từ' }))
    expect(onSelectTab).toHaveBeenCalledWith('add')
  })

  it('hiện đúng các số liệu cơ bản: tổng số từ, đã học, cần ôn hôm nay', () => {
    dataMock = { decks, words, reviewDays: [], dueCount: 2 }
    render(<StatsPanel />)
    expect(valueFor('tổng số từ')).toBe('1')
    expect(valueFor('đã học')).toBe('1') // học 20 lần → đã học
    expect(valueFor('cần ôn hôm nay')).toBe('2')
  })

  it('thẻ Quiz liệt kê từ hay sai nhất kèm số lần sai', () => {
    dataMock = { decks, words, reviewDays: [], dueCount: 0 }
    render(<StatsPanel />)
    expect(screen.getByText('Hay sai nhất')).toBeInTheDocument()
    expect(screen.getByText('sai 1/4 lần')).toBeInTheDocument()
  })

  it('từ chưa sai lần nào: không hiện mục "Hay sai nhất"', () => {
    dataMock = { decks, words: [{ ...words[0], quiz_wrong: 0 }], reviewDays: [], dueCount: 0 }
    render(<StatsPanel />)
    expect(screen.queryByText('Hay sai nhất')).not.toBeInTheDocument()
  })

  it('chuỗi = 0: hiện thông điệp mời bắt đầu, không có chữ "mất chuỗi"', () => {
    dataMock = { decks, words, reviewDays: [], dueCount: 0 }
    render(<StatsPanel />)
    expect(screen.getByText(/bắt đầu một chuỗi mới/i)).toBeInTheDocument()
  })

  it('có chuỗi ngày học liên tục: hiện đúng số ngày trong thẻ 🔥', () => {
    const reviewDays = [
      { day: dayKey(0), count: 1 },
      { day: dayKey(1), count: 1 },
      { day: dayKey(2), count: 1 },
    ]
    dataMock = { decks, words, reviewDays, dueCount: 0 }
    render(<StatsPanel />)
    expect(valueFor('ngày liên tục')).toBe('3')
  })

  it('chuỗi vừa chạm mốc 3 ngày lần đầu → hiện toast ăn mừng đúng 1 lần', () => {
    const reviewDays = [
      { day: dayKey(0), count: 1 },
      { day: dayKey(1), count: 1 },
      { day: dayKey(2), count: 1 },
    ]
    dataMock = { decks, words, reviewDays, dueCount: 0 }
    const { rerender } = render(<StatsPanel />)
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('3 ngày'), 'success')
    toast.mockClear()
    // Mở lại màn Thống kê lần nữa với cùng streak — KHÔNG được ăn mừng lặp lại.
    rerender(<StatsPanel />)
    expect(toast).not.toHaveBeenCalled()
  })

  it('chuỗi chưa chạm mốc nào (VD 2 ngày) → không có toast ăn mừng', () => {
    const reviewDays = [
      { day: dayKey(0), count: 1 },
      { day: dayKey(1), count: 1 },
    ]
    dataMock = { decks, words, reviewDays, dueCount: 0 }
    render(<StatsPanel />)
    expect(toast).not.toHaveBeenCalled()
  })

  it('2 tài khoản khác nhau trên cùng máy ăn mừng mốc độc lập nhau', () => {
    const reviewDays = [
      { day: dayKey(0), count: 1 },
      { day: dayKey(1), count: 1 },
      { day: dayKey(2), count: 1 },
    ]
    dataMock = { decks, words, reviewDays, dueCount: 0 }
    authMock = { user: { id: 'u1' } }
    render(<StatsPanel />)
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('3 ngày'), 'success')
    toast.mockClear()
    authMock = { user: { id: 'u2' } }
    render(<StatsPanel />)
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('3 ngày'), 'success')
  })

  it('hiển thị tiếng Anh khi đổi ngôn ngữ', async () => {
    await i18n.changeLanguage('en')
    dataMock = { decks, words, reviewDays: [{ day: dayKey(0), count: 1 }], dueCount: 2 }
    const { container } = render(<StatsPanel />)
    expect(screen.getByRole('heading', { name: 'Stats' })).toBeInTheDocument()
    expect(valueFor('due today')).toBe('2')
    expect(screen.getByText('Learned (1)')).toBeInTheDocument()
    expect(screen.getByText('3 correct / 4 answered')).toBeInTheDocument()
    // Số nhiều: hôm nay 1 lượt ôn, các ngày khác 0.
    expect(container.querySelector('[title="1 review"]')).not.toBeNull()
    expect(container.querySelectorAll('[title="0 reviews"]')).toHaveLength(6)
    // Nhãn thứ trong tuần theo tiếng Anh.
    const today = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()]
    expect(screen.getByText(today)).toBeInTheDocument()
  })
})

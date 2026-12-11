// Test component bằng React Testing Library — mock các context hook (useData/useGroups/
// useConfirm) thay vì dựng cả cây Provider thật, để test nhanh và tách biệt khỏi Supabase.
// canManageWord (lib/permissions.js) dùng bản THẬT (không mock) vì đây chính là logic quan
// trọng nhất cần test: từ dùng chung phải ẩn nút Sửa/Xoá đúng theo vai trò.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import WordListPanel from './WordListPanel'

const deckName = (id) => (id === 'd1' ? 'Deck A' : id === 'd2' ? 'Deck B (nhóm)' : 'Chưa phân loại')
const deckColor = () => '#111'
const deleteWord = vi.fn()
const patchWordLocal = vi.fn()
const updateWord = vi.fn().mockResolvedValue({ ok: true })

const decks = [
  { id: 'd1', name: 'Deck A', color: '#111', group_id: null },
  { id: 'd2', name: 'Deck B (nhóm)', color: '#222', group_id: 'g1' },
]
const DAY = 24 * 60 * 60 * 1000
const ago = (days) => new Date(Date.now() - days * DAY).toISOString()
// Thứ tự như máy chủ trả về: mới thêm trước.
// apple: chưa học, đủ thông tin · banana: đã học (25 lần), thiếu phiên âm · shared: đang học, đến hạn ôn,
// quên nhiều lần (khó nhớ tự động), thiếu ví dụ.
const words = [
  {
    id: 'w1',
    word: 'apple',
    meaning: 'quả táo',
    tags: [],
    deck_id: 'd1',
    user_id: 'u1',
    pos: ['noun'],
    ipa: '/ˈæp.əl/',
    example: 'An apple a day.',
    created_at: ago(0),
    study_count: 0,
    repetitions: 0,
    interval_days: 0,
    due_at: ago(0),
    due_at_rev: ago(0),
  },
  {
    id: 'w2',
    word: 'banana',
    meaning: 'quả chuối',
    tags: ['khó nhớ'],
    deck_id: 'd1',
    user_id: 'u1',
    pos: ['noun'],
    example: 'A ripe banana.',
    created_at: ago(10),
    study_count: 25,
    repetitions: 4,
    interval_days: 30,
    due_at: ago(-20),
    due_at_rev: ago(-25),
    lapses: 1,
  },
  {
    id: 'w3',
    word: 'shared',
    meaning: 'từ chung',
    tags: [],
    deck_id: 'd2',
    user_id: 'other',
    pos: ['verb'],
    ipa: '/ʃeəd/',
    created_at: ago(40),
    study_count: 9,
    repetitions: 2,
    interval_days: 3,
    due_at: ago(1),
    due_at_rev: ago(-2),
    lapses: 7,
  },
]

vi.mock('../contexts/useData', () => ({
  useData: () => ({ decks, words, deckName, deckColor, deleteWord, patchWordLocal, updateWord }),
}))
vi.mock('../contexts/useGroups', () => ({
  // roleByGroupId RỖNG (không có 'g1') + isSystemAdmin=false => KHÔNG quản lý được deck d2/từ w3,
  // đúng tình huống "thành viên thường xem từ dùng chung, không sửa/xoá được".
  useGroups: () => ({ roleByGroupId: new Map(), isSystemAdmin: false }),
}))
vi.mock('../contexts/useConfirm', () => ({
  useConfirm: () => () => Promise.resolve(true), // luôn "đồng ý" khi test xoá
}))

beforeEach(() => localStorage.clear())

const shownWords = () => screen.getAllByRole('listitem').map((li) => li.querySelector('.font-serif').textContent)

async function openFilters(user) {
  await user.click(screen.getByRole('button', { name: /Bộ lọc/ }))
}

describe('WordListPanel', () => {
  it('hiện đủ 3 từ khi chưa lọc gì', () => {
    render(<WordListPanel onEditWord={vi.fn()} />)
    expect(screen.getByText('apple')).toBeInTheDocument()
    expect(screen.getByText('banana')).toBeInTheDocument()
    expect(screen.getByText('shared')).toBeInTheDocument()
  })

  it('lọc theo ô tìm kiếm chỉ còn đúng từ khớp', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    await user.type(screen.getByPlaceholderText('Tìm từ, nghĩa hoặc nhãn…'), 'ban')
    expect(screen.queryByText('apple')).not.toBeInTheDocument()
    expect(screen.getByText('banana')).toBeInTheDocument()
  })

  it('lọc theo chủ đề chỉ còn từ thuộc chủ đề đó', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    await user.selectOptions(screen.getByDisplayValue('Tất cả chủ đề'), 'd2')
    expect(screen.queryByText('apple')).not.toBeInTheDocument()
    expect(screen.getByText('shared')).toBeInTheDocument()
  })

  it('lọc theo nhãn chỉ còn từ có nhãn đó', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    await openFilters(user)
    await user.selectOptions(screen.getByLabelText('Lọc theo nhãn'), 'khó nhớ')
    expect(screen.getByText('banana')).toBeInTheDocument()
    expect(screen.queryByText('apple')).not.toBeInTheDocument()
  })

  it('từ cá nhân có đủ nút Sửa/Xoá, từ dùng chung (không phải trưởng nhóm) chỉ có ổ khoá', () => {
    render(<WordListPanel onEditWord={vi.fn()} />)
    const appleRow = screen.getByText('apple').closest('li')
    expect(within(appleRow).getByTitle('Sửa')).toBeInTheDocument()
    expect(within(appleRow).getByTitle('Xoá')).toBeInTheDocument()

    const sharedRow = screen.getByText('shared').closest('li')
    expect(within(sharedRow).queryByTitle('Sửa')).not.toBeInTheDocument()
    expect(within(sharedRow).queryByTitle('Xoá')).not.toBeInTheDocument()
    expect(within(sharedRow).getByTitle('Chỉ trưởng nhóm mới sửa/xoá được từ dùng chung')).toBeInTheDocument()
  })

  it('bấm Xoá rồi xác nhận sẽ gọi deleteWord với đúng từ', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    const appleRow = screen.getByText('apple').closest('li')
    await user.click(within(appleRow).getByTitle('Xoá'))
    expect(deleteWord).toHaveBeenCalledWith(words[0])
  })

  it('bấm cờ khó nhớ gọi patchWordLocal + updateWord với tags đã thêm', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    const appleRow = screen.getByText('apple').closest('li')
    await user.click(within(appleRow).getByTitle('Đánh dấu khó nhớ'))
    expect(patchWordLocal).toHaveBeenCalledWith('w1', { tags: ['khó nhớ'] })
    expect(updateWord).toHaveBeenCalledWith('w1', { tags: ['khó nhớ'] })
  })

  it('tìm theo nghĩa và theo một phần của nhãn, không phân biệt hoa/thường', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    const box = screen.getByPlaceholderText('Tìm từ, nghĩa hoặc nhãn…')
    await user.type(box, 'CHUỐI')
    expect(screen.getByText('banana')).toBeInTheDocument()
    expect(screen.queryByText('apple')).not.toBeInTheDocument()
    await user.clear(box)
    await user.type(box, 'khó')
    expect(screen.getByText('banana')).toBeInTheDocument()
    expect(screen.queryByText('shared')).not.toBeInTheDocument()
  })

  it('không khớp vắt qua hai trường (cuối từ + đầu nghĩa)', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    await user.type(screen.getByPlaceholderText('Tìm từ, nghĩa hoặc nhãn…'), 'applequả')
    expect(screen.queryByText('apple')).not.toBeInTheDocument()
  })

  it('không còn từ nào khớp → nút xoá bộ lọc xoá luôn chữ trong ô tìm kiếm', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    const box = screen.getByPlaceholderText('Tìm từ, nghĩa hoặc nhãn…')
    await user.type(box, 'zzz')
    await user.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }))
    expect(box).toHaveValue('')
    expect(screen.getByText('apple')).toBeInTheDocument()
  })

  it('lọc theo tình trạng học: chưa học, đang học, đã học (theo số lần học), đến hạn ôn, khó nhớ', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    await openFilters(user)
    const status = screen.getByLabelText('Tình trạng học')
    await user.selectOptions(status, 'Chưa học (0 lần)')
    expect(shownWords()).toEqual(['apple'])
    await user.selectOptions(status, 'Đang học (1–19 lần)')
    expect(shownWords()).toEqual(['shared'])
    await user.selectOptions(status, 'Đã học (từ 20 lần)')
    expect(shownWords()).toEqual(['banana'])
    await user.selectOptions(status, 'Đến hạn ôn')
    expect(shownWords()).toEqual(['shared'])
    await user.selectOptions(status, 'Khó nhớ')
    expect(shownWords()).toEqual(['banana', 'shared'])
  })

  it('lọc theo từ loại chỉ hiện loại đang có từ', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    await openFilters(user)
    const pos = screen.getByLabelText('Từ loại')
    expect(
      within(pos)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Mọi từ loại', 'danh từ', 'động từ'])
    await user.selectOptions(pos, 'động từ')
    expect(shownWords()).toEqual(['shared'])
  })

  it('lọc theo ngày thêm và theo thông tin còn thiếu', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    await openFilters(user)
    await user.selectOptions(screen.getByLabelText('Ngày thêm'), '30 ngày qua')
    expect(shownWords()).toEqual(['apple', 'banana'])
    await user.selectOptions(screen.getByLabelText('Ngày thêm'), 'Hôm nay')
    expect(shownWords()).toEqual(['apple'])

    await user.selectOptions(screen.getByLabelText('Ngày thêm'), 'Mọi lúc')
    await user.selectOptions(screen.getByLabelText('Còn thiếu'), 'Thiếu phiên âm')
    expect(shownWords()).toEqual(['banana'])
    await user.selectOptions(screen.getByLabelText('Còn thiếu'), 'Thiếu câu ví dụ')
    expect(shownWords()).toEqual(['shared'])
  })

  it('sắp xếp, và nhớ cách sắp xếp cho lần mở sau', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<WordListPanel onEditWord={vi.fn()} />)
    await openFilters(user)
    const sort = screen.getByLabelText('Sắp xếp')
    await user.selectOptions(sort, 'Z → A')
    expect(shownWords()).toEqual(['shared', 'banana', 'apple'])
    await user.selectOptions(sort, 'Cũ nhất trước')
    expect(shownWords()).toEqual(['shared', 'banana', 'apple'])
    await user.selectOptions(sort, 'Hay quên nhất')
    expect(shownWords()).toEqual(['shared', 'banana', 'apple'])
    await user.selectOptions(sort, 'Sắp đến hạn ôn')
    expect(shownWords()).toEqual(['shared', 'banana', 'apple'])
    await user.selectOptions(sort, 'A → Z')
    expect(shownWords()).toEqual(['apple', 'banana', 'shared'])

    unmount()
    render(<WordListPanel onEditWord={vi.fn()} />)
    // Bảng bộ lọc vẫn mở và giữ A → Z.
    expect(screen.getByLabelText('Sắp xếp')).toHaveValue('az')
  })

  it('nút Bộ lọc hiện số bộ lọc đang dùng; "Bỏ các bộ lọc" trả về đủ từ', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    await openFilters(user)
    await user.selectOptions(screen.getByLabelText('Tình trạng học'), 'learning')
    await user.selectOptions(screen.getByLabelText('Từ loại'), 'động từ')
    expect(screen.getByRole('button', { name: /đang dùng 2 bộ lọc/ })).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByRole('button', { name: 'Bỏ các bộ lọc' }))
    expect(shownWords()).toEqual(['apple', 'banana', 'shared'])
  })

  it('bấm nhãn trên một từ sẽ mở bảng bộ lọc và lọc theo nhãn đó', async () => {
    const user = userEvent.setup()
    render(<WordListPanel onEditWord={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: '#khó nhớ' }))
    expect(screen.getByLabelText('Lọc theo nhãn')).toHaveValue('khó nhớ')
    expect(shownWords()).toEqual(['banana'])
  })
})

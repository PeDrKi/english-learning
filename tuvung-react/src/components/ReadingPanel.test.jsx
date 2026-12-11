import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ReadingPanel from './ReadingPanel'

const api = vi.hoisted(() => ({
  listReadings: vi.fn(),
  insertReading: vi.fn(),
  updateReading: vi.fn(),
  deleteReading: vi.fn(),
}))
vi.mock('../api/readingsApi', () => api)
const colApi = vi.hoisted(() => ({
  listCollections: vi.fn(),
  createCollection: vi.fn(),
  updateCollection: vi.fn(),
  deleteCollection: vi.fn(),
}))
vi.mock('../api/readingCollectionsApi', () => colApi)
vi.mock('../api/readingCommunityApi', () => ({
  pendingSuggestionCounts: () => Promise.resolve({ data: [], error: null }),
}))
const nav = vi.hoisted(() => ({ goToTab: vi.fn() }))
vi.mock('../lib/navigate', () => nav)

const addWord = vi.fn()
const updateWord = vi.fn()
const upsertDeckLocal = vi.fn()
const createPhrase = vi.fn()
const editPhrase = vi.fn()
const toast = vi.fn()
const confirm = vi.fn()
let words = [{ id: 'wc', word: 'Coffee', deck_id: null }]
const decks = [
  { id: 'd-book', name: 'Harry Potter', user_id: 'me', group_id: null },
  { id: 'd-followed', name: 'Cộng đồng', followed: true },
]
vi.mock('../contexts/useData', () => ({
  useData: () => ({ words, addWord, updateWord, decks, upsertDeckLocal }),
}))
let phrases = []
vi.mock('../contexts/usePhrases', () => ({ usePhrases: () => ({ phrases, createPhrase, editPhrase }) }))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => confirm }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

const TEXT = 'A: Would you like some coffee?\nB: I used to drink it every morning, but not anymore.'
const reading = (over = {}) => ({ id: 'r1', title: 'Quán cà phê', content: TEXT, notes: [], ...over })
const echo = (id) => (_idOrPayload, payload) =>
  Promise.resolve({ data: { id, title: '', content: '', notes: [], ...(payload ?? _idOrPayload) }, error: null })

const BOOK = {
  id: 'c-book',
  name: 'Harry Potter',
  description: '',
  deck_id: 'd-book',
  deck_name: 'Harry Potter',
  reading_count: 2,
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  words = [{ id: 'wc', word: 'Coffee', deck_id: null }]
  phrases = []
  confirm.mockResolvedValue(true)
  colApi.listCollections.mockResolvedValue({ data: [], error: null })
  api.insertReading.mockImplementation(echo('new1'))
  api.updateReading.mockImplementation((id, payload) => echo(id)(id, payload))
  api.deleteReading.mockResolvedValue({ data: null, error: null })
})

// Bôi đen `phrase` trong văn bản đang hiển thị, như người dùng kéo chuột.
function selectInText(phrase) {
  const root = screen.getByText((_, el) => el?.className?.includes?.('whitespace-pre-wrap') && el.textContent === TEXT)
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node
  while ((node = walker.nextNode())) {
    const at = node.textContent.indexOf(phrase)
    if (at < 0) continue
    const range = document.createRange()
    range.setStart(node, at)
    range.setEnd(node, at + phrase.length)
    const sel = window.getSelection()
    sel.removeAllRanges()
    sel.addRange(range)
    document.dispatchEvent(new Event('selectionchange'))
    return
  }
  throw new Error(`không thấy "${phrase}"`)
}

describe('ReadingPanel', () => {
  it('chưa có bài: mở sẵn ô dán văn bản; gõ xong tự tạo bài trên server', async () => {
    api.listReadings.mockResolvedValue({ data: [], error: null })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    const box = await screen.findByLabelText('Văn bản tiếng Anh')
    await user.type(box, 'Hello world.')
    await waitFor(() => expect(api.insertReading).toHaveBeenCalledTimes(1), { timeout: 2000 })
    expect(api.insertReading.mock.calls[0][0]).toMatchObject({ content: 'Hello world.', notes: [] })
    await waitFor(() => expect(screen.getByText('Đã lưu')).toBeInTheDocument())
  })

  it('bôi đen một cụm → chọn Ngữ pháp → thành ghi chú kèm câu chứa nó, rồi tự lưu', async () => {
    api.listReadings.mockResolvedValue({ data: [reading()], error: null })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await screen.findByText('Quán cà phê', { selector: 'option' })

    act(() => selectInText('used to drink'))
    const bar = await screen.findByRole('toolbar')
    expect(bar).toHaveTextContent('Ghi “used to drink” là:')
    await user.click(within(bar).getByRole('button', { name: 'Ngữ pháp' }))

    await user.click(screen.getByRole('tab', { name: 'Ghi chú (1)' }))
    expect(screen.getByLabelText('Ngữ pháp')).toHaveValue('used to drink')
    expect(screen.getByLabelText('Câu trong bài')).toHaveValue('B: I used to drink it every morning, but not anymore.')

    await waitFor(() => expect(api.updateReading).toHaveBeenCalled(), { timeout: 2000 })
    const [id, payload] = api.updateReading.mock.calls.at(-1)
    expect(id).toBe('r1')
    expect(payload.notes).toEqual([expect.objectContaining({ type: 'grammar', text: 'used to drink', saved_to: null })])
  })

  it('ghi chú từ vựng có nghĩa → Lưu vào Sổ từ, đánh dấu đã lưu', async () => {
    const note = {
      id: 'n1',
      type: 'word',
      text: 'anymore',
      meaning: '',
      explanation: '',
      example: 'but not anymore.',
      saved_to: null,
    }
    api.listReadings.mockResolvedValue({ data: [reading({ notes: [note] })], error: null })
    addWord.mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111', word: 'anymore' })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await user.click(await screen.findByRole('tab', { name: 'Ghi chú (1)' }))

    const saveBtn = screen.getByRole('button', { name: 'Lưu vào Sổ từ' })
    expect(saveBtn).toBeDisabled() // chưa có nghĩa
    await user.type(screen.getByLabelText('Nghĩa'), 'nữa')
    await user.click(saveBtn)
    expect(addWord).toHaveBeenCalledWith({
      word: 'anymore',
      meaning: 'nữa',
      example: 'but not anymore.',
      deck_id: null,
    })
    expect(await screen.findByText('Đã lưu vào Sổ từ')).toBeInTheDocument()
  })

  it('"Từ mới": bỏ qua từ đã có trong Sổ từ, gạch chân từ mới trong bài; chạm để thêm vào ghi chú', async () => {
    api.listReadings.mockResolvedValue({ data: [reading()], error: null })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await user.click(await screen.findByRole('button', { name: 'Từ mới' }))
    expect(screen.queryByRole('button', { name: 'coffee' })).not.toBeInTheDocument()
    // chip trong danh sách gợi ý + chữ gạch chân trong bài
    const [chip, inText] = screen.getAllByRole('button', { name: 'morning' })
    expect(inText).toHaveAttribute('title', 'Chưa có trong Sổ từ — bấm để thêm vào ghi chú')
    await user.click(inText)
    expect(screen.getByRole('tab', { name: 'Ghi chú (1)' })).toBeInTheDocument()
    // đã ghi chú → giờ là chỗ tô của ghi chú, không còn là "từ mới"
    expect(screen.getByRole('button', { name: 'morning' })).toHaveAttribute('title', 'Từ vựng — bấm để xem ghi chú')
    expect(chip).not.toBeInTheDocument()
  })

  it('bài dài: mỗi đoạn một ô bản dịch tự viết, tự lưu theo thứ tự đoạn', async () => {
    const essay = 'First paragraph here.\n\nSecond paragraph, with a twist.'
    api.listReadings.mockResolvedValue({
      data: [reading({ content: essay, translations: ['Đoạn một.'] })],
      error: null,
    })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    expect(await screen.findByLabelText('Bản dịch đoạn 1')).toHaveValue('Đoạn một.')
    await user.type(screen.getByLabelText('Bản dịch đoạn 2'), 'Đoạn hai.')
    await waitFor(() => expect(api.updateReading).toHaveBeenCalled(), { timeout: 2000 })
    expect(api.updateReading.mock.calls.at(-1)[1].translations).toEqual(['Đoạn một.', 'Đoạn hai.'])
  })

  it('tab Câu / đoạn ngắn: chỉ hiện câu ngắn; câu mới tạo với kind short; lưu cả câu vào Câu giao tiếp', async () => {
    api.listReadings.mockResolvedValue({
      data: [reading(), reading({ id: 's1', kind: 'short', title: '', content: 'Break a leg!', translations: [] })],
      error: null,
    })
    createPhrase.mockResolvedValue({ id: '22222222-2222-4222-8222-222222222222' })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await screen.findByText('Quán cà phê', { selector: 'option' })
    await user.click(screen.getByRole('tab', { name: /Câu \/ đoạn ngắn.*\(1\)/ }))
    expect(screen.queryByText('Quán cà phê', { selector: 'option' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Các câu đã lưu (1)' })).toBeInTheDocument()

    const save = screen.getByRole('button', { name: 'Lưu cả câu vào Câu giao tiếp' })
    expect(save).toBeDisabled() // chưa có bản dịch
    await user.type(screen.getByLabelText('Bản dịch của bạn'), 'Chúc may mắn!')
    await user.click(save)
    expect(createPhrase).toHaveBeenCalledWith(
      expect.objectContaining({ phrase: 'Break a leg!', meaning: 'Chúc may mắn!' }),
    )
    expect(await screen.findByText('Đã lưu câu vào Câu giao tiếp')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Câu mới' }))
    await user.type(screen.getByLabelText('Câu / đoạn tiếng Anh'), 'See you.')
    await waitFor(() => expect(api.insertReading).toHaveBeenCalled(), { timeout: 2000 })
    expect(api.insertReading.mock.calls[0][0]).toMatchObject({ kind: 'short', content: 'See you.' })
  })

  it('xoá bài: gọi API rồi chuyển sang bài còn lại', async () => {
    api.listReadings.mockResolvedValue({
      data: [reading(), reading({ id: 'r2', title: 'Bài hai', content: 'Second.' })],
      error: null,
    })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await screen.findByText('Quán cà phê', { selector: 'option' })
    await user.click(screen.getByRole('button', { name: 'Xoá bài' }))
    await waitFor(() => expect(api.deleteReading).toHaveBeenCalledWith('r1'))
    await waitFor(() => expect(screen.getByPlaceholderText('VD: Bài báo về biến đổi khí hậu')).toHaveValue('Bài hai'))
  })

  it('ghi chú: người học tự chọn — thêm vào Câu giao tiếp (kể cả ghi chú loại Từ vựng); chưa bấm thì không thêm gì', async () => {
    const note = {
      id: 'n1',
      type: 'word',
      text: 'not anymore',
      meaning: 'không còn nữa',
      explanation: '',
      example: '',
      saved_to: null,
    }
    api.listReadings.mockResolvedValue({ data: [reading({ notes: [note] })], error: null })
    createPhrase.mockResolvedValue({ id: '33333333-3333-4333-8333-333333333333' })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await user.click(await screen.findByRole('tab', { name: 'Ghi chú (1)' }))
    expect(screen.getByText(/chỉ nằm trong ghi chú/)).toBeInTheDocument()
    expect(addWord).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Lưu vào Câu giao tiếp' }))
    expect(createPhrase).toHaveBeenCalledWith(
      expect.objectContaining({ phrase: 'not anymore', meaning: 'không còn nữa', deck_id: null }),
    )
    expect(await screen.findByText('Đã lưu vào Câu giao tiếp')).toBeInTheDocument()
    expect(addWord).not.toHaveBeenCalled()
  })

  it('đã có trong Sổ từ (cùng chữ) → chỉ liên kết, không tạo bản trùng, không cần nghĩa', async () => {
    const note = { id: 'n1', type: 'word', text: 'coffee', meaning: '', explanation: '', example: '', saved_to: null }
    api.listReadings.mockResolvedValue({ data: [reading({ notes: [note] })], error: null })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await user.click(await screen.findByRole('tab', { name: 'Ghi chú (1)' }))
    await user.click(screen.getByRole('button', { name: 'Lưu vào Sổ từ' }))
    expect(addWord).not.toHaveBeenCalled()
    expect(await screen.findByText('Đã lưu vào Sổ từ')).toBeInTheDocument()
    await waitFor(() => expect(api.updateReading).toHaveBeenCalled(), { timeout: 2000 })
    expect(api.updateReading.mock.calls.at(-1)[1].notes[0].saved_to).toEqual({ kind: 'word', id: 'wc' })
  })

  it('lọc theo bộ: chỉ hiện bài trong bộ theo thứ tự trang; bài mới tạo khi đang xem bộ thì vào bộ đó', async () => {
    colApi.listCollections.mockResolvedValue({ data: [BOOK], error: null })
    api.listReadings.mockResolvedValue({
      data: [
        reading({ id: 'p2', title: 'Trang hai', collection_id: 'c-book', position: 1 }),
        reading({ id: 'loose', title: 'Bài lẻ' }),
        reading({ id: 'p1', title: 'Trang một', collection_id: 'c-book', position: 0 }),
      ],
      error: null,
    })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await screen.findByText('Bài lẻ', { selector: 'option' })
    await user.selectOptions(screen.getByLabelText('Bộ'), 'c-book')
    const picker = screen.getByLabelText('Bài đọc')
    expect([...picker.options].map((o) => o.textContent)).toEqual(['Trang một', 'Trang hai'])
    expect(screen.getByText('Từ và câu thông dụng lưu từ bộ này vào chủ đề "Harry Potter".')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Bài mới' }))
    await user.type(screen.getByLabelText('Văn bản tiếng Anh'), 'Page three.')
    await waitFor(() => expect(api.insertReading).toHaveBeenCalled(), { timeout: 2000 })
    expect(api.insertReading.mock.calls[0][0]).toMatchObject({ collection_id: 'c-book', content: 'Page three.' })

    await user.selectOptions(screen.getByLabelText('Bộ'), 'notes')
    expect([...screen.getByLabelText('Bài đọc').options].map((o) => o.textContent)).toEqual(['Bài lẻ'])
  })

  it('từ lưu từ bài trong bộ vào chủ đề của bộ', async () => {
    colApi.listCollections.mockResolvedValue({ data: [BOOK], error: null })
    const note = {
      id: 'n1',
      type: 'word',
      text: 'anymore',
      meaning: 'nữa',
      explanation: '',
      example: 'x',
      saved_to: null,
    }
    api.listReadings.mockResolvedValue({ data: [reading({ collection_id: 'c-book', notes: [note] })], error: null })
    addWord.mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111' })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await user.click(await screen.findByRole('tab', { name: 'Ghi chú (1)' }))
    await user.click(screen.getByRole('button', { name: 'Lưu vào Sổ từ' }))
    expect(addWord).toHaveBeenCalledWith(expect.objectContaining({ word: 'anymore', deck_id: 'd-book' }))
  })

  it('chuyển bài vào bộ → hỏi rồi chuyển các từ/câu đã lưu sang chủ đề của bộ', async () => {
    colApi.listCollections.mockResolvedValue({ data: [BOOK], error: null })
    words = [{ id: 'w1', word: 'anymore', deck_id: null }]
    phrases = [{ id: 'p1', phrase: 'Would you like', deck_id: null }]
    const notes = [
      {
        id: 'n1',
        type: 'word',
        text: 'anymore',
        meaning: 'nữa',
        explanation: '',
        example: '',
        saved_to: { kind: 'word', id: 'w1' },
      },
      {
        id: 'n2',
        type: 'phrase',
        text: 'Would you like',
        meaning: 'bạn có muốn',
        explanation: '',
        example: '',
        saved_to: { kind: 'phrase', id: 'p1' },
      },
      { id: 'n3', type: 'grammar', text: 'used to', meaning: '', explanation: '', example: '', saved_to: null },
    ]
    api.listReadings.mockResolvedValue({ data: [reading({ notes })], error: null })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await screen.findByText('Quán cà phê', { selector: 'option' })
    await user.selectOptions(screen.getByLabelText('Bộ của bài này'), 'c-book')
    await waitFor(() => expect(api.updateReading).toHaveBeenCalledWith('r1', { collection_id: 'c-book' }))
    await waitFor(() => expect(confirm).toHaveBeenCalled())
    expect(confirm.mock.calls[0][1]).toContain('2 từ / câu')
    await waitFor(() => expect(updateWord).toHaveBeenCalledWith('w1', { deck_id: 'd-book' }))
    expect(editPhrase).toHaveBeenCalledWith('p1', { deck_id: 'd-book' })
  })

  it('tạo bộ mới: mặc định tự tạo chủ đề cùng tên; chủ đề cộng đồng đã lưu không có trong danh sách gắn', async () => {
    api.listReadings.mockResolvedValue({ data: [], error: null })
    colApi.createCollection.mockResolvedValue({
      data: {
        ...BOOK,
        id: 'c-new',
        name: 'Báo',
        deck_id: 'd-new',
        deck_name: 'Báo',
        reading_count: 0,
        deck: { id: 'd-new', name: 'Báo' },
      },
      error: null,
    })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await user.click(await screen.findByRole('button', { name: 'Bộ mới' }))
    const dialog = screen.getByRole('dialog')
    const deckSelect = within(dialog).getByLabelText('Chủ đề từ vựng đi kèm')
    expect([...deckSelect.options].map((o) => o.textContent)).toEqual(['Tạo chủ đề mới cùng tên', 'Harry Potter'])
    await user.type(within(dialog).getByLabelText('Tên bộ'), 'Báo')
    await user.click(within(dialog).getByRole('button', { name: 'Tạo bộ' }))
    expect(colApi.createCollection).toHaveBeenCalledWith({ name: 'Báo', description: '' })
    await waitFor(() => expect(upsertDeckLocal).toHaveBeenCalledWith({ id: 'd-new', name: 'Báo' }))
    expect(screen.getByLabelText('Bộ')).toHaveValue('c-new')
  })

  it('"Học chủ đề này": mở tab Học lọc sẵn chủ đề của bộ', async () => {
    colApi.listCollections.mockResolvedValue({ data: [BOOK], error: null })
    words = [
      { id: 'w1', word: 'wand', deck_id: 'd-book' },
      { id: 'w2', word: 'owl', deck_id: 'd-book' },
    ]
    localStorage.setItem('tuvung-reading-collection', 'c-book')
    api.listReadings.mockResolvedValue({ data: [reading({ collection_id: 'c-book' })], error: null })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await user.click(await screen.findByRole('button', { name: 'Học chủ đề này (2 từ)' }))
    expect(sessionStorage.getItem('tuvung-study-deck')).toBe('d-book')
    expect(nav.goToTab).toHaveBeenCalledWith('study')
  })

  it('xoá bộ (giữ bài): bài về Ghi chú', async () => {
    colApi.listCollections.mockResolvedValue({ data: [BOOK], error: null })
    colApi.deleteCollection.mockResolvedValue({ data: null, error: null })
    localStorage.setItem('tuvung-reading-collection', 'c-book')
    api.listReadings.mockResolvedValue({ data: [reading({ collection_id: 'c-book' })], error: null })
    const user = userEvent.setup()
    render(<ReadingPanel />)
    await user.click(await screen.findByRole('button', { name: 'Quản lý bộ' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xoá bộ' }))
    await waitFor(() => expect(colApi.deleteCollection).toHaveBeenCalledWith('c-book', { deleteReadings: false }))
    expect(confirm.mock.calls[0][1]).toContain('chuyển về Ghi chú')
    await waitFor(() => expect(screen.getByLabelText('Bộ của bài này')).toHaveValue(''))
  })
})

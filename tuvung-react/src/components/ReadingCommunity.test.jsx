import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ShareReadingDialog from './ShareReadingDialog'
import ExploreReadings from './ExploreReadings'
import ReadingSuggestDialog from './ReadingSuggestDialog'

const api = vi.hoisted(() => ({
  listPublicReadings: vi.fn(),
  getPublic: vi.fn(),
  publish: vi.fn(),
  unpublish: vi.fn(),
  follow: vi.fn(),
  unfollow: vi.fn(),
  copy: vi.fn(),
  listComments: vi.fn(),
  addComment: vi.fn(),
  deleteComment: vi.fn(),
  createSuggestion: vi.fn(),
  listSuggestions: vi.fn(),
  listMySuggestions: vi.fn(),
  acceptSuggestion: vi.fn(),
  rejectSuggestion: vi.fn(),
  withdrawSuggestion: vi.fn(),
}))
vi.mock('../api/readingCommunityApi', () => api)
vi.mock('../api/communityApi', () => ({ reportContent: vi.fn() }))

const toast = vi.fn()
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))
const confirmDialog = vi.fn(() => Promise.resolve(true))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => confirmDialog }))
const addWord = vi.fn()
const upsertDeckLocal = vi.fn()
vi.mock('../contexts/useData', () => ({
  useData: () => ({ words: [{ id: 'w', word: 'Proud' }], addWord, upsertDeckLocal }),
}))
const createPhrase = vi.fn()
vi.mock('../contexts/usePhrases', () => ({ usePhrases: () => ({ phrases: [], createPhrase }) }))

const COLLECTION = {
  id: 'c1',
  name: 'Harry Potter',
  description: 'Tập 1',
  deck_id: 'd1',
  deck_name: 'Harry Potter',
  is_public: false,
  include_translations: true,
}

beforeEach(() => {
  vi.clearAllMocks()
  api.listComments.mockResolvedValue({ data: [], error: null })
  api.listMySuggestions.mockResolvedValue({ data: [], error: null })
  api.listSuggestions.mockResolvedValue({ data: [], error: null })
})

describe('ShareReadingDialog', () => {
  it('chia sẻ bộ: phải tích cam kết bản quyền; mặc định kèm bản dịch + chủ đề đi kèm', async () => {
    api.publish.mockResolvedValue({ data: { deck_published: true }, error: null })
    const onChanged = vi.fn()
    const user = userEvent.setup()
    render(<ShareReadingDialog type="collection" target={COLLECTION} onClose={vi.fn()} onChanged={onChanged} />)
    const share = screen.getByRole('button', { name: 'Chia sẻ' })
    expect(share).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Kèm bản dịch của tôi' })).toBeChecked()
    // Nguyên văn mặc định ẨN.
    expect(screen.getByRole('checkbox', { name: /Kèm nguyên văn/ })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Chia sẻ cả chủ đề từ vựng đi kèm/ })).toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: /có quyền chia sẻ/ }))
    await user.click(share)
    expect(api.publish).toHaveBeenCalledWith('collection', 'c1', {
      description: 'Tập 1',
      include_translations: true,
      include_content: false,
      publish_deck: true,
    })
    expect(onChanged).toHaveBeenCalledWith(expect.objectContaining({ is_public: true }))
  })

  it('bài lẻ không kèm bản dịch; đang công khai thì tắt được', async () => {
    api.publish.mockResolvedValue({ data: {}, error: null })
    api.unpublish.mockResolvedValue({ data: { ok: true }, error: null })
    const user = userEvent.setup()
    const { unmount } = render(
      <ShareReadingDialog type="reading" target={{ id: 'r1', is_public: false }} onClose={vi.fn()} />,
    )
    expect(screen.queryByRole('checkbox', { name: /chủ đề từ vựng/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Kèm bản dịch của tôi' }))
    await user.click(screen.getByRole('checkbox', { name: /có quyền chia sẻ/ }))
    await user.click(screen.getByRole('button', { name: 'Chia sẻ' }))
    expect(api.publish).toHaveBeenCalledWith('reading', 'r1', { include_translations: false, include_content: false })
    unmount()

    const onChanged = vi.fn()
    render(
      <ShareReadingDialog
        type="reading"
        target={{ id: 'r1', is_public: true }}
        onClose={vi.fn()}
        onChanged={onChanged}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Tắt chia sẻ' }))
    expect(api.unpublish).toHaveBeenCalledWith('reading', 'r1')
    expect(onChanged).toHaveBeenCalledWith({ is_public: false })
  })
})

describe('ExploreReadings', () => {
  it('danh sách bộ + bài lẻ; lọc "Đã lưu"', async () => {
    api.listPublicReadings.mockResolvedValue({
      data: [
        {
          type: 'collection',
          id: 'c1',
          title: 'Harry Potter',
          description: 'Tập 1',
          reading_count: 2,
          note_count: 3,
          follower_count: 1,
          owner_name: 'Bob',
          owner_tag: 'AB12',
        },
        {
          type: 'reading',
          id: 'r9',
          title: '',
          description: 'Breaking news today.',
          note_count: 0,
          follower_count: 0,
          owner_name: null,
          owner_tag: 'CD34',
        },
      ],
      error: null,
    })
    const user = userEvent.setup()
    render(<ExploreReadings open={null} onOpenChange={vi.fn()} />)
    expect(await screen.findByText('Harry Potter')).toBeInTheDocument()
    expect(screen.getByText('Breaking news today.')).toBeInTheDocument()
    expect(screen.getByText('Bộ bài đọc')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Đã lưu' }))
    await waitFor(() => expect(api.listPublicReadings).toHaveBeenLastCalledWith({ q: '', saved: true }))
  })

  it('xem bộ: trang có ghi chú tô màu, bản dịch, lưu ghi chú vào Sổ từ; lưu vào thư viện; sao chép', async () => {
    api.getPublic.mockResolvedValue({
      data: {
        ...COLLECTION,
        mine: false,
        followed: false,
        follower_count: 0,
        owner_name: 'Bob',
        owner_tag: 'AB12',
        readings: [
          {
            id: 'p1',
            kind: 'long',
            title: '',
            content: 'He was proud of it.',
            notes: [
              { id: 'n1', type: 'word', text: 'proud', meaning: 'tự hào' },
              { id: 'n2', type: 'phrase', text: 'of it', meaning: 'về điều đó' },
            ],
            translations: ['Anh ấy tự hào về điều đó.'],
            translations_shared: true,
          },
        ],
      },
      error: null,
    })
    api.follow.mockResolvedValue({ data: { followed: true }, error: null })
    api.copy.mockResolvedValue({ data: { readings_copied: 1, deck: { id: 'd9', name: 'Harry Potter' } }, error: null })
    const user = userEvent.setup()
    render(<ExploreReadings open={{ type: 'collection', id: 'c1' }} onOpenChange={vi.fn()} />)
    expect(await screen.findByText('Anh ấy tự hào về điều đó.')).toBeInTheDocument()
    expect(screen.getByText('proud', { selector: 'mark' })).toBeInTheDocument()

    // "proud" đã có trong Sổ từ (khác hoa thường) → báo, không cho lưu trùng; "of it" lưu vào Câu giao tiếp.
    const notes = screen.getByRole('heading', { name: 'Ghi chú (2)' }).parentElement.parentElement
    expect(within(notes).getByText('Đã có trong Sổ từ')).toBeInTheDocument()
    const savePhrase = within(notes).getAllByRole('button', { name: 'Lưu vào Câu giao tiếp' })
    await user.click(savePhrase[1])
    expect(createPhrase).toHaveBeenCalledWith(expect.objectContaining({ phrase: 'of it', meaning: 'về điều đó' }))

    await user.click(screen.getByRole('button', { name: 'Lưu vào thư viện' }))
    expect(api.follow).toHaveBeenCalledWith('collection', 'c1')
    expect(await screen.findByRole('button', { name: 'Bỏ lưu' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sao chép' }))
    expect(api.copy).toHaveBeenCalledWith('collection', 'c1')
    await waitFor(() => expect(upsertDeckLocal).toHaveBeenCalledWith({ id: 'd9', name: 'Harry Potter' }))

    // Hai luồng nhận xét: trang đang xem + cả bộ.
    expect(api.listComments).toHaveBeenCalledWith('collection', 'c1', 'p1')
    expect(api.listComments).toHaveBeenCalledWith('collection', 'c1')
  })

  it('không kèm bản dịch → báo người chia sẻ không chia sẻ bản dịch; mục không còn → thông báo', async () => {
    api.getPublic.mockResolvedValueOnce({
      data: {
        id: 'r1',
        kind: 'short',
        title: 'Tin',
        content: 'Hi.',
        notes: [],
        translations: [],
        translations_shared: false,
        mine: false,
        followed: false,
        follower_count: 0,
        collection: null,
      },
      error: null,
    })
    const { unmount } = render(<ExploreReadings open={{ type: 'reading', id: 'r1' }} onOpenChange={vi.fn()} />)
    expect(await screen.findByText('Người chia sẻ không chia sẻ bản dịch.')).toBeInTheDocument()
    unmount()
    api.getPublic.mockResolvedValueOnce({ data: null, error: { status: 404, message: 'x' } })
    render(<ExploreReadings open={{ type: 'reading', id: 'gone' }} onOpenChange={vi.fn()} />)
    expect(await screen.findByText('Bài đọc này không còn được chia sẻ')).toBeInTheDocument()
  })

  it('nguyên văn bị ẩn: báo rõ, vẫn hiện bản dịch và ghi chú', async () => {
    api.getPublic.mockResolvedValue({
      data: {
        id: 'r2',
        kind: 'long',
        title: 'Chương 1',
        content: '',
        content_shared: false,
        notes: [{ id: 'n1', type: 'word', text: 'wand', meaning: 'đũa phép', example: 'He raised his wand.' }],
        translations: ['Đoạn một.', '', 'Đoạn ba.'],
        translations_shared: true,
        mine: false,
        followed: false,
        follower_count: 0,
        collection: null,
      },
      error: null,
    })
    render(<ExploreReadings open={{ type: 'reading', id: 'r2' }} onOpenChange={vi.fn()} />)
    expect(await screen.findByText(/Người chia sẻ ẩn nguyên văn/)).toBeInTheDocument()
    expect(screen.getByText('Đoạn một.')).toBeInTheDocument()
    expect(screen.getByText('Đoạn ba.')).toBeInTheDocument()
    expect(screen.getByText('đũa phép')).toBeInTheDocument()
    expect(screen.getByText('“He raised his wand.”')).toBeInTheDocument()
  })
})

describe('đề xuất sửa bài đọc (đợt 2)', () => {
  const READING = {
    id: 'r1',
    kind: 'long',
    title: 'Tin',
    content: 'He was prowd.\n\nShe smiled.',
    content_shared: true,
    notes: [{ id: 'n1', type: 'word', text: 'proud', meaning: 'tự hào', explanation: '', example: '' }],
    translations: ['Anh ấy tự hào.'],
    translations_shared: true,
    mine: false,
    followed: false,
    follower_count: 0,
    collection: null,
  }

  it('người xem: đề xuất sửa ghi chú chỉ gửi trường đã đổi', async () => {
    api.getPublic.mockResolvedValue({ data: READING, error: null })
    api.createSuggestion.mockResolvedValue({ data: { id: 's1' }, error: null })
    const user = userEvent.setup()
    render(<ExploreReadings open={{ type: 'reading', id: 'r1' }} onOpenChange={vi.fn()} />)
    await user.click(await screen.findByRole('button', { name: 'Đề xuất sửa' }))
    const send = screen.getByRole('button', { name: 'Gửi đề xuất' })
    expect(send).toBeDisabled() // chưa đổi gì
    const meaning = screen.getByLabelText('Nghĩa')
    await user.clear(meaning)
    await user.type(meaning, 'kiêu hãnh')
    await user.click(send)
    expect(api.createSuggestion).toHaveBeenCalledWith('r1', {
      kind: 'edit_note',
      note_id: 'n1',
      proposed: { meaning: 'kiêu hãnh' },
      reason: '',
    })
  })

  it('người xem: mỗi đoạn có "Đề xuất bản dịch" và "Sửa chính tả"; nguyên văn ẩn thì chỉ còn bản dịch', async () => {
    api.getPublic.mockResolvedValueOnce({ data: READING, error: null })
    const { unmount } = render(<ExploreReadings open={{ type: 'reading', id: 'r1' }} onOpenChange={vi.fn()} />)
    expect(await screen.findAllByRole('button', { name: /Đề xuất bản dịch/ })).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: /Sửa chính tả/ })).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Đề xuất thêm ghi chú' })).toBeInTheDocument()
    unmount()
    api.getPublic.mockResolvedValueOnce({ data: { ...READING, content: '', content_shared: false }, error: null })
    render(<ExploreReadings open={{ type: 'reading', id: 'r1' }} onOpenChange={vi.fn()} />)
    expect(await screen.findAllByRole('button', { name: /Đề xuất bản dịch/ })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /Sửa chính tả/ })).not.toBeInTheDocument()
  })

  it('chính tả: chữ không có trong đoạn thì không gửi được', async () => {
    api.createSuggestion.mockResolvedValue({ data: {}, error: null })
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(
      <ReadingSuggestDialog
        kind="typo"
        readingId="r1"
        collectionId="c1"
        paragraph={0}
        paragraphText="He was prowd."
        onClose={onClose}
      />,
    )
    await user.type(screen.getByLabelText('Chữ đang sai'), 'zzz')
    expect(screen.getByText(/Không thấy đoạn chữ này/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gửi đề xuất' })).toBeDisabled()
    await user.clear(screen.getByLabelText('Chữ đang sai'))
    await user.type(screen.getByLabelText('Chữ đang sai'), 'prowd')
    await user.type(screen.getByLabelText('Sửa thành'), 'proud')
    await user.click(screen.getByRole('button', { name: 'Gửi đề xuất' }))
    expect(api.createSuggestion).toHaveBeenCalledWith('r1', {
      kind: 'typo',
      paragraph: 0,
      proposed: { find: 'prowd', replace: 'proud' },
      reason: '',
      collection_id: 'c1',
    })
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('chủ bài: thấy hàng chờ duyệt, không có nút đề xuất; xung đột thì hỏi lại rồi áp dụng (force)', async () => {
    api.getPublic.mockResolvedValue({ data: { ...READING, mine: true }, error: null })
    api.listSuggestions
      .mockResolvedValueOnce({
        data: [
          {
            id: 's1',
            kind: 'translation',
            paragraph: 1,
            proposed: { text: 'Cô ấy mỉm cười.' },
            current: { text: '' },
            base: { text: '' },
            reason: 'Thiếu bản dịch',
            author_name: 'Alice',
            author_tag: 'AB12',
            conflict: true,
          },
        ],
        error: null,
      })
      .mockResolvedValue({ data: [], error: null })
    api.acceptSuggestion
      .mockResolvedValueOnce({ data: null, error: { status: 409, code: 'suggestion_conflict', message: 'x' } })
      .mockResolvedValueOnce({ data: { status: 'accepted' }, error: null })
    const user = userEvent.setup()
    render(<ExploreReadings open={{ type: 'reading', id: 'r1' }} onOpenChange={vi.fn()} />)
    expect(await screen.findByText('Đề xuất chờ duyệt (1)')).toBeInTheDocument()
    expect(screen.getByText('Bản dịch đoạn 2')).toBeInTheDocument()
    expect(screen.getByText('Cô ấy mỉm cười.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Đề xuất bản dịch/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Đồng ý' }))
    await waitFor(() => expect(api.acceptSuggestion).toHaveBeenLastCalledWith('s1', { note: '', force: true }))
    expect(confirmDialog).toHaveBeenCalled()
    // Áp dụng xong: hàng chờ trống, bài được tải lại.
    await waitFor(() => expect(screen.queryByText('Đề xuất chờ duyệt (1)')).not.toBeInTheDocument())
    expect(api.getPublic).toHaveBeenCalledTimes(2)
  })
})

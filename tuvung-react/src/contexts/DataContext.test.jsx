import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataProvider } from './DataContext'
import { useData } from './useData'

// Test này render THẬT SỰ DataProvider (không mock useData như các test component khác trong
// repo) — chỉ mock lớp src/api/*.js. Lý do: DataContext.jsx vừa được sửa để bọc mọi hàm bằng
// useCallback() + value bằng useMemo() (tránh re-render oan cho mọi consumer, xem "Quy ước
// Context" trong ARCHITECTURE.md) — loại lỗi dễ mắc nhất khi làm việc này là khai thiếu 1
// dependency, khiến hàm bị "đóng băng" (stale closure) với state cũ. Test dưới đây cố tình gọi
// createDeck() 2 lần liên tiếp để phát hiện đúng loại lỗi đó: nếu ai đó lỡ bỏ `decks` khỏi mảng
// dependency của createDeck, lần gọi thứ 2 sẽ vẫn dùng decks.length cũ (=0) để chọn màu, thay vì
// giá trị đúng (=1) sau khi chủ đề đầu tiên đã được thêm vào state.

const toast = vi.fn()
const user = { id: 'u1' }

vi.mock('./useAuth', () => ({ useAuth: () => ({ user }) }))
vi.mock('./useToast', () => ({ useToast: () => toast }))

vi.mock('../api/decksApi', () => ({
  listDecks: vi.fn(() => Promise.resolve({ data: [], error: null })),
  insertDeck: vi.fn((payload) => Promise.resolve({ data: { id: 'd-' + payload.color, ...payload }, error: null })),
  deleteDeck: vi.fn(() => Promise.resolve({ error: null })),
}))
vi.mock('../api/chaptersApi', () => ({ listChapters: vi.fn(async () => ({ data: [], error: null })) }))
vi.mock('../api/wordsApi', () => ({
  listWords: vi.fn(() => Promise.resolve({ data: [], error: null })),
  insertWord: vi.fn((payload) => Promise.resolve({ data: { id: 'w1', ...payload }, error: null })),
  updateWordContent: vi.fn(() => Promise.resolve({ error: null })),
  deleteWord: vi.fn(() => Promise.resolve({ error: null })),
}))
vi.mock('../api/progressApi', () => ({
  listMyProgress: vi.fn(() => Promise.resolve({ data: [], error: null })),
  upsertProgress: vi.fn(() => Promise.resolve({ error: null })),
}))
vi.mock('../api/reviewLogApi', () => ({
  listRecentReviewLog: vi.fn(() => Promise.resolve({ data: [], error: null })),
  listReviewDays: vi.fn(() => Promise.resolve({ data: [], error: null })),
  insertReviewLogEntry: vi.fn(() => Promise.resolve({ error: null })),
}))

import * as decksApi from '../api/decksApi'

function Harness() {
  const data = useData()
  return (
    <div>
      <div data-testid="deck-count">{data.decks.length}</div>
      <ul data-testid="deck-colors">
        {data.decks.map((d) => (
          <li key={d.id}>{d.color}</li>
        ))}
      </ul>
      <button onClick={() => data.createDeck('Chủ đề ' + (data.decks.length + 1))}>Tạo chủ đề</button>
    </div>
  )
}

describe('DataContext — createDeck không bị stale closure sau khi decks đổi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('lần tạo chủ đề thứ 2 dùng đúng decks.length MỚI (sau lần 1) để chọn màu tiếp theo, không lặp lại màu đầu', async () => {
    const usr = userEvent.setup()
    render(
      <DataProvider>
        <Harness />
      </DataProvider>,
    )

    // Chờ refreshAll() (chạy trong useEffect lúc mount) tải xong danh sách rỗng ban đầu.
    await waitFor(() => expect(screen.getByTestId('deck-count')).toHaveTextContent('0'))

    await usr.click(screen.getByText('Tạo chủ đề'))
    await waitFor(() => expect(screen.getByTestId('deck-count')).toHaveTextContent('1'))

    await usr.click(screen.getByText('Tạo chủ đề'))
    await waitFor(() => expect(screen.getByTestId('deck-count')).toHaveTextContent('2'))

    // 2 lệnh insertDeck() thật sự gửi lên phải mang 2 màu KHÁC NHAU — nếu createDeck() bị stale
    // closure (thiếu `decks` trong deps), cả 2 lần đều tính từ decks.length=0 và ra CÙNG 1 màu.
    const calls = decksApi.insertDeck.mock.calls
    expect(calls).toHaveLength(2)
    expect(calls[0][0].color).not.toBe(calls[1][0].color)
  })
})

describe('DataContext — lỗi tải lần đầu', () => {
  beforeEach(() => vi.clearAllMocks())

  function ErrorHarness() {
    const data = useData()
    return (
      <div>
        <div data-testid="state">
          {data.loaded ? (data.loadError ? `error:${data.loadError.status}` : 'ok') : 'loading'}
        </div>
        <div data-testid="empty">{String(data.isEmpty)}</div>
        <button onClick={() => data.refreshAll()}>Thử lại</button>
      </div>
    )
  }

  it('máy chủ lỗi 500 và không có bản sao trên máy → loadError (KHÔNG coi là tài khoản trống); thử lại thành công thì hết lỗi', async () => {
    const wordsApi = await import('../api/wordsApi')
    wordsApi.listWords.mockResolvedValueOnce({
      data: null,
      error: { code: 'internal_error', message: 'x', status: 500 },
    })
    render(
      <DataProvider>
        <ErrorHarness />
      </DataProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('error:500'))
    expect(screen.getByTestId('empty')).toHaveTextContent('false')
    expect(toast).not.toHaveBeenCalled()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Thử lại' }))
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('ok'))
  })
})

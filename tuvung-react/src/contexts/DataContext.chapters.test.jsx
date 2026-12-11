import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataProvider } from './DataContext'
import { useData } from './useData'

// Chương: tải kèm khi mở app, và các thao tác giữ state cục bộ khớp với máy chủ (đặc biệt là
// xoá chương phải trả các chủ đề trong đó về "chưa xếp chương", giống ON DELETE SET NULL).

const toast = vi.fn()
const user = { id: 'u1' }

vi.mock('./useAuth', () => ({ useAuth: () => ({ user }) }))
vi.mock('./useToast', () => ({ useToast: () => toast }))
vi.mock('../api/decksApi', () => ({
  listDecks: vi.fn(async () => ({
    data: [
      { id: 'd1', name: 'Bài 1', chapter_id: 'c1', group_id: null },
      { id: 'd2', name: 'Bài 2', chapter_id: 'c1', group_id: null },
      { id: 'd3', name: 'Lẻ', chapter_id: null, group_id: null },
    ],
    error: null,
  })),
  insertDeck: vi.fn(async (payload) => ({ data: { id: 'd-new', ...payload }, error: null })),
  updateDeckChapter: vi.fn(async () => ({ error: null })),
}))
vi.mock('../api/chaptersApi', () => ({
  listChapters: vi.fn(async () => ({ data: [{ id: 'c1', name: 'Chương 1', group_id: null }], error: null })),
  insertChapter: vi.fn(async (payload) => ({ data: { id: 'c2', group_id: null, ...payload }, error: null })),
  updateChapterName: vi.fn(async () => ({ error: null })),
  deleteChapter: vi.fn(async () => ({ error: null })),
}))
vi.mock('../api/wordsApi', () => ({ listWords: vi.fn(async () => ({ data: [], error: null })) }))
vi.mock('../api/progressApi', () => ({ listMyProgress: vi.fn(async () => ({ data: [], error: null })) }))
vi.mock('../api/reviewLogApi', () => ({
  listRecentReviewLog: vi.fn(async () => ({ data: [], error: null })),
  listReviewDays: vi.fn(async () => ({ data: [], error: null })),
}))

import * as decksApi from '../api/decksApi'
import * as chaptersApi from '../api/chaptersApi'

function Harness() {
  const data = useData()
  return (
    <div>
      <div data-testid="chapters">{data.chapters.map((c) => c.name).join(',')}</div>
      <div data-testid="decks">{data.decks.map((d) => `${d.id}:${d.chapter_id ?? '-'}`).join(',')}</div>
      <button onClick={() => data.createChapter('Chương 2')}>tạo chương</button>
      <button onClick={() => data.renameChapter('c1', 'Chương Một')}>đổi tên</button>
      <button onClick={() => data.setDeckChapter('d3', 'c1')}>xếp d3</button>
      <button onClick={() => data.deleteChapter(data.chapters.find((c) => c.id === 'c1'))}>xoá c1</button>
      <button onClick={() => data.createDeck('Bài 3', { chapterId: 'c1' })}>tạo bài</button>
    </div>
  )
}

function setup() {
  render(
    <DataProvider>
      <Harness />
    </DataProvider>,
  )
  return userEvent.setup()
}

describe('DataContext — chương', () => {
  beforeEach(() => vi.clearAllMocks())

  it('tải chương cùng lúc với chủ đề', async () => {
    setup()
    await waitFor(() => expect(screen.getByTestId('chapters')).toHaveTextContent('Chương 1'))
    expect(screen.getByTestId('decks')).toHaveTextContent('d1:c1,d2:c1,d3:-')
  })

  it('tải chương lỗi không chặn app: chủ đề vẫn hiện', async () => {
    chaptersApi.listChapters.mockResolvedValueOnce({ data: null, error: { status: 500, message: 'x' } })
    setup()
    await waitFor(() => expect(screen.getByTestId('decks')).toHaveTextContent('d1:c1'))
    expect(screen.getByTestId('chapters')).toHaveTextContent('')
  })

  it('tạo, đổi tên chương và xếp chủ đề vào chương', async () => {
    const usr = setup()
    await waitFor(() => expect(screen.getByTestId('chapters')).toHaveTextContent('Chương 1'))
    await usr.click(screen.getByText('tạo chương'))
    await waitFor(() => expect(screen.getByTestId('chapters')).toHaveTextContent('Chương 1,Chương 2'))
    expect(chaptersApi.insertChapter).toHaveBeenCalledWith({ name: 'Chương 2' })

    await usr.click(screen.getByText('đổi tên'))
    await waitFor(() => expect(screen.getByTestId('chapters')).toHaveTextContent('Chương Một,Chương 2'))

    await usr.click(screen.getByText('xếp d3'))
    await waitFor(() => expect(screen.getByTestId('decks')).toHaveTextContent('d3:c1'))
    expect(decksApi.updateDeckChapter).toHaveBeenCalledWith('d3', 'c1')
  })

  it('xếp chủ đề bị máy chủ từ chối thì giữ nguyên và báo lỗi', async () => {
    decksApi.updateDeckChapter.mockResolvedValueOnce({ error: { status: 400, code: 'chapter_scope_mismatch' } })
    const usr = setup()
    await waitFor(() => expect(screen.getByTestId('chapters')).toHaveTextContent('Chương 1'))
    await usr.click(screen.getByText('xếp d3'))
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.any(String), 'error'))
    expect(screen.getByTestId('decks')).toHaveTextContent('d3:-')
  })

  it('xoá chương: các chủ đề trong đó về "chưa xếp chương", không chủ đề nào bị xoá', async () => {
    const usr = setup()
    await waitFor(() => expect(screen.getByTestId('chapters')).toHaveTextContent('Chương 1'))
    await usr.click(screen.getByText('xoá c1'))
    await waitFor(() => expect(screen.getByTestId('chapters')).toHaveTextContent(''))
    expect(screen.getByTestId('decks')).toHaveTextContent('d1:-,d2:-,d3:-')
  })

  it('tạo chủ đề thẳng vào chương gửi kèm chapter_id', async () => {
    const usr = setup()
    await waitFor(() => expect(screen.getByTestId('chapters')).toHaveTextContent('Chương 1'))
    await usr.click(screen.getByText('tạo bài'))
    await waitFor(() => expect(screen.getByTestId('decks')).toHaveTextContent('d-new:c1'))
    expect(decksApi.insertDeck.mock.calls[0][0]).toMatchObject({ name: 'Bài 3', chapter_id: 'c1' })
  })
})

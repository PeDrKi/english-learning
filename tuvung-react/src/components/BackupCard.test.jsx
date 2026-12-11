import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from '../i18n'
import BackupCard from './BackupCard'

const exportAsJSON = vi.fn()
const exportAsCSV = vi.fn()
const parseImportFile = vi.fn()
const importWords = vi.fn()
const toast = vi.fn()
const importCollocations = vi.fn()
let collocationsMock = { collocations: [], importCollocations }
let collocationRows = []
let collocationsSkipped = 0

let dataMock = { decks: [], words: [{ id: 'w1' }], importWords }

vi.mock('../contexts/useData', () => ({ useData: () => dataMock }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))
vi.mock('../contexts/useCollocations', () => ({ useCollocations: () => collocationsMock }))
vi.mock('../lib/importExport', () => ({
  exportAsJSON: (...args) => exportAsJSON(...args),
  exportAsCSV: (...args) => exportAsCSV(...args),
  parseImportBundle: async (...args) => ({
    words: await parseImportFile(...args),
    collocations: collocationRows,
    collocationsSkipped,
  }),
}))

function selectFile(input, file) {
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('BackupCard', () => {
  it('chưa có từ nào: bấm Xuất JSON/CSV chỉ báo lỗi, không gọi hàm xuất', async () => {
    dataMock = { decks: [], words: [], importWords }
    const user = userEvent.setup()
    render(<BackupCard />)
    await user.click(screen.getByRole('button', { name: /Xuất JSON/ }))
    expect(exportAsJSON).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith('Chưa có từ nào để xuất.', 'error')
  })

  it('có từ: bấm Xuất JSON gọi exportAsJSON(decks, words) và báo thành công', async () => {
    const decks = [{ id: 'd1' }]
    const words = [{ id: 'w1' }]
    dataMock = { decks, words, importWords }
    toast.mockClear()
    const user = userEvent.setup()
    render(<BackupCard />)
    await user.click(screen.getByRole('button', { name: /Xuất JSON/ }))
    expect(exportAsJSON).toHaveBeenCalledWith(decks, words, [])
    expect(toast).toHaveBeenCalledWith('Đã tải file sao lưu JSON.', 'success')
  })

  it('có từ: bấm Xuất CSV gọi exportAsCSV(decks, words)', async () => {
    const decks = [{ id: 'd1' }]
    const words = [{ id: 'w1' }]
    dataMock = { decks, words, importWords }
    const user = userEvent.setup()
    render(<BackupCard />)
    await user.click(screen.getByRole('button', { name: /Xuất CSV/ }))
    expect(exportAsCSV).toHaveBeenCalledWith(decks, words)
  })

  it('chọn file hợp lệ: đọc rows rồi gọi importWords, báo kết quả gồm số từ đã nhập/chủ đề mới/bỏ qua', async () => {
    dataMock = { decks: [], words: [{ id: 'w1' }], importWords }
    parseImportFile.mockResolvedValue([{ word: 'apple', meaning: 'quả táo' }])
    importWords.mockResolvedValue({ imported: 1, decksCreated: 1, skipped: 2 })
    toast.mockClear()
    const { container } = render(<BackupCard />)
    const input = container.querySelector('input[type="file"]')
    const file = new File(['x'], 'backup.json', { type: 'application/json' })
    selectFile(input, file)
    await screen.findByRole('button', { name: /Nhập từ file/ }) // đợi quay lại trạng thái bình thường
    expect(importWords).toHaveBeenCalledWith([{ word: 'apple', meaning: 'quả táo' }])
    expect(toast).toHaveBeenCalledWith(
      'Đã nhập 1 từ, tạo 1 chủ đề con mới, bỏ qua 2 dòng trùng/thiếu dữ liệu.',
      'success',
    )
  })

  it('file không có dữ liệu từ vựng (rows rỗng) → chỉ báo lỗi, KHÔNG gọi importWords', async () => {
    dataMock = { decks: [], words: [{ id: 'w1' }], importWords }
    parseImportFile.mockResolvedValue([])
    importWords.mockClear()
    toast.mockClear()
    const { container } = render(<BackupCard />)
    const input = container.querySelector('input[type="file"]')
    selectFile(input, new File(['x'], 'empty.csv', { type: 'text/csv' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('File không có dữ liệu từ vựng.', 'error'))
    expect(importWords).not.toHaveBeenCalled()
  })

  it('đọc file lỗi (parseImportFile reject) → báo đúng thông báo lỗi và tắt trạng thái "Đang nhập…"', async () => {
    dataMock = { decks: [], words: [{ id: 'w1' }], importWords }
    parseImportFile.mockRejectedValue(new Error('File không đúng định dạng.'))
    toast.mockClear()
    const { container } = render(<BackupCard />)
    const input = container.querySelector('input[type="file"]')
    selectFile(input, new File(['x'], 'broken.json', { type: 'application/json' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('File không đúng định dạng.', 'error'))
    expect(screen.getByRole('button', { name: /Nhập từ file/ })).not.toBeDisabled()
  })

  it('trong lúc đang nhập, nút "Nhập từ file" hiện "Đang nhập…" và bị disabled', async () => {
    dataMock = { decks: [], words: [{ id: 'w1' }], importWords }
    let resolveParse
    parseImportFile.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveParse = resolve
        }),
    )
    const { container } = render(<BackupCard />)
    const input = container.querySelector('input[type="file"]')
    selectFile(input, new File(['x'], 'backup.json', { type: 'application/json' }))
    const busyBtn = await screen.findByRole('button', { name: 'Đang nhập…' })
    expect(busyBtn).toBeDisabled()
    resolveParse([])
    await screen.findByRole('button', { name: /Nhập từ file/ })
  })

  it('hiển thị tiếng Anh khi đổi ngôn ngữ (kể cả số ít/số nhiều trong câu báo kết quả nhập)', async () => {
    await i18n.changeLanguage('en')
    dataMock = { decks: [], words: [{ id: 'w1' }], importWords }
    parseImportFile.mockResolvedValue([{ word: 'apple', meaning: 'quả táo' }])
    importWords.mockResolvedValue({ imported: 1, decksCreated: 2, skipped: 1 })
    toast.mockClear()
    const { container } = render(<BackupCard />)
    expect(screen.getByText('Backup & restore')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Export CSV/ })).toBeInTheDocument()
    // Tên cột CSV là dữ liệu — không dịch.
    expect(screen.getByText('word, meaning, meaning_en, example, ipa, audio_url, deck, tags, pos')).toBeInTheDocument()
    selectFile(container.querySelector('input[type="file"]'), new File(['x'], 'backup.json'))
    await vi.waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        'Imported 1 word, created 2 new subtopics, skipped 1 duplicate or incomplete row.',
        'success',
      ),
    )
  })

  it('câu báo kết quả nhập tiếng Việt đủ 4 biến thể (có/không tạo chủ đề, có/không bỏ qua)', async () => {
    dataMock = { decks: [], words: [{ id: 'w1' }], importWords }
    parseImportFile.mockResolvedValue([{ word: 'apple', meaning: 'quả táo' }])
    const cases = [
      [{ imported: 3, decksCreated: 0, skipped: 0 }, 'Đã nhập 3 từ.', 'success'],
      [{ imported: 3, decksCreated: 1, skipped: 0 }, 'Đã nhập 3 từ, tạo 1 chủ đề con mới.', 'success'],
      [{ imported: 0, decksCreated: 0, skipped: 4 }, 'Đã nhập 0 từ, bỏ qua 4 dòng trùng/thiếu dữ liệu.', 'error'],
    ]
    for (const [result, message, kind] of cases) {
      importWords.mockResolvedValue(result)
      toast.mockClear()
      const { container, unmount } = render(<BackupCard />)
      selectFile(container.querySelector('input[type="file"]'), new File(['x'], 'backup.json'))
      await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(message, kind))
      unmount()
    }
  })

  it('file JSON có collocation: nhập từ trước, rồi nhập collocation với chủ đề vừa tạo; báo riêng kết quả', async () => {
    const deckIdByName = new Map([['travel', 'd9']])
    importWords.mockReset()
    importWords.mockResolvedValue({ imported: 1, skipped: 0, decksCreated: 1, deckIdByName })
    parseImportFile.mockReset()
    parseImportFile.mockResolvedValue([{ word: 'go', meaning: 'đi' }])
    collocationRows = [
      { kind: 'prepositional_verb', headword: 'rely', answer: 'on', meaning: 'dựa vào', deck: 'Travel' },
    ]
    importCollocations.mockReset()
    importCollocations.mockResolvedValue({ imported: 1, skipped: 0 })
    dataMock = { decks: [], words: [], importWords }
    toast.mockClear()
    const r = render(<BackupCard />)
    selectFile(r.container.querySelector('input[type="file"]'), new File(['{}'], 'b.json'))
    await vi.waitFor(() => expect(importCollocations).toHaveBeenCalledWith(collocationRows, deckIdByName))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Đã nhập 1 collocation.', 'success'))
    collocationRows = []
  })

  it('file chỉ có collocation loại đã bỏ ("Mẫu động từ"): không gọi API, báo số mục bị bỏ qua', async () => {
    importWords.mockReset()
    parseImportFile.mockReset()
    parseImportFile.mockResolvedValue([])
    collocationRows = []
    collocationsSkipped = 2
    importCollocations.mockReset()
    dataMock = { decks: [], words: [], importWords }
    toast.mockClear()
    const r = render(<BackupCard />)
    selectFile(r.container.querySelector('input[type="file"]'), new File(['{}'], 'b.json'))
    await vi.waitFor(() => expect(toast).toHaveBeenCalled())
    expect(importCollocations).not.toHaveBeenCalled()
    expect(importWords).not.toHaveBeenCalled()
    expect(toast.mock.calls[0][0]).toContain('2')
    expect(toast.mock.calls[0][1]).toBe('error')
    collocationsSkipped = 0
  })

  it('chỉ có collocation (không có từ): vẫn xuất được JSON', async () => {
    const collocations = [{ id: 'c1' }]
    collocationsMock = { collocations, importCollocations }
    dataMock = { decks: [], words: [], importWords }
    exportAsJSON.mockClear()
    const user = userEvent.setup()
    render(<BackupCard />)
    await user.click(screen.getByRole('button', { name: /Xuất JSON/ }))
    expect(exportAsJSON).toHaveBeenCalledWith([], [], collocations)
    collocationsMock = { collocations: [], importCollocations }
  })
})

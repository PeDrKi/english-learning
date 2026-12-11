import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AddWordPanel from './AddWordPanel'

const decks = [{ id: 'd1', name: 'Deck A', color: '#111', group_id: null }]
const bulkAddWords = vi.fn()
const addWord = vi.fn().mockResolvedValue({ id: 'w1', word: 'apple' })
const updateWord = vi.fn().mockResolvedValue({ ok: true })
const toast = vi.fn()

let words = []
vi.mock('../contexts/useData', () => ({
  useData: () => ({ decks, words, addWord, updateWord, bulkAddWords }),
}))
vi.mock('../contexts/useGroups', () => ({ useGroups: () => ({ groups: [] }) }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))
let confirmAnswer = true
const confirmDialog = vi.fn(() => Promise.resolve(confirmAnswer))
vi.mock('../contexts/useConfirm', () => ({ useConfirm: () => confirmDialog }))
const dictLookup = vi.fn()
vi.mock('../lib/dictionary', async (importOriginal) => ({
  ...(await importOriginal()),
  lookupWord: (...args) => dictLookup(...args),
}))

// AddWordPanel giờ đã có <label htmlFor> liên kết đúng id với từng input/textarea (sửa ở giai
// đoạn trợ năng tiếp cận) — dùng getByLabelText thay vì getByPlaceholderText, vừa đúng cách
// người dùng bàn phím/trình đọc màn hình thực sự xác định ô nhập, vừa gián tiếp test luôn việc
// liên kết label/input không bị hỏng.
describe('AddWordPanel', () => {
  it('chỉ gõ khoảng trắng (qua được required của HTML nhưng trim() thành rỗng) — báo lỗi qua toast, không gọi addWord', async () => {
    // Input có thuộc tính `required` của HTML nên submit với ô RỖNG bị trình duyệt/jsdom chặn
    // trước khi tới handleSubmit — không test được validate JS theo cách đó. Gõ khoảng trắng thì
    // qua được required (chuỗi không rỗng) nhưng handleSubmit tự trim() nên vẫn phải báo lỗi.
    const user = userEvent.setup()
    render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    await user.type(screen.getByLabelText('Từ tiếng Anh'), '   ')
    await user.type(screen.getByLabelText('Nghĩa tiếng Việt'), '   ')
    await user.click(screen.getByRole('button', { name: 'Lưu từ vựng' }))
    expect(addWord).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith('Cần nhập từ và nghĩa.', 'error')
  })

  it('nhập đủ từ + nghĩa rồi lưu sẽ gọi addWord với đúng payload', async () => {
    const user = userEvent.setup()
    render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    await user.type(screen.getByLabelText('Từ tiếng Anh'), 'resilient')
    await user.type(screen.getByLabelText('Nghĩa tiếng Việt'), 'kiên cường')
    await user.click(screen.getByRole('button', { name: 'Lưu từ vựng' }))
    expect(addWord).toHaveBeenCalledWith(
      expect.objectContaining({ word: 'resilient', meaning: 'kiên cường', deck_id: null }),
    )
  })

  it('nghĩa tiếng Anh: gõ tay được, gửi kèm payload; tra cứu không ghi đè nội dung đã gõ', async () => {
    addWord.mockClear()
    dictLookup.mockReset()
    dictLookup.mockResolvedValue({ word: 'resilient', englishDefinition: 'from dictionary' })
    const user = userEvent.setup()
    render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    await user.type(screen.getByLabelText('Nghĩa tiếng Anh (không bắt buộc)'), 'my own definition')
    await user.type(screen.getByLabelText('Từ tiếng Anh'), 'resilient')
    await user.click(screen.getByRole('button', { name: 'Tra cứu' }))
    await waitFor(() => expect(dictLookup).toHaveBeenCalled())
    expect(screen.getByLabelText('Nghĩa tiếng Anh (không bắt buộc)')).toHaveValue('my own definition')
    await user.type(screen.getByLabelText('Nghĩa tiếng Việt'), 'kiên cường')
    await user.click(screen.getByRole('button', { name: 'Lưu từ vựng' }))
    expect(addWord).toHaveBeenCalledWith(
      expect.objectContaining({ word: 'resilient', meaning: 'kiên cường', meaning_en: 'my own definition' }),
    )
  })

  it('bấm "Lưu từ vựng" nhiều lần liên tiếp trong lúc còn đang chờ mạng chỉ gọi addWord 1 lần (chống lưu trùng)', async () => {
    let resolveAdd
    addWord.mockReset()
    addWord.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAdd = resolve
        }),
    )
    const user = userEvent.setup()
    render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    await user.type(screen.getByLabelText('Từ tiếng Anh'), 'resilient')
    await user.type(screen.getByLabelText('Nghĩa tiếng Việt'), 'kiên cường')
    const btn = screen.getByRole('button', { name: 'Lưu từ vựng' })
    await user.click(btn)
    expect(btn).toBeDisabled()
    await user.click(btn)
    await user.click(btn)
    expect(addWord).toHaveBeenCalledTimes(1)
    resolveAdd({ id: 'w1', word: 'resilient' })
    await screen.findByRole('button', { name: 'Lưu từ vựng' })
    expect(screen.getByRole('button', { name: 'Lưu từ vựng' })).not.toBeDisabled()
  })

  it('thêm từ đã có sẵn: hỏi lại trước, bấm huỷ thì KHÔNG thêm', async () => {
    words = [{ id: 'w1', word: 'Apple', meaning: 'quả táo' }]
    confirmAnswer = false
    addWord.mockClear()
    confirmDialog.mockClear()
    const user = userEvent.setup()
    render(<AddWordPanel />)
    await user.type(screen.getByLabelText(/Từ tiếng Anh/), 'apple') // khác hoa/thường vẫn là trùng
    await user.type(screen.getByLabelText(/Nghĩa tiếng Việt/), 'quả táo')
    await user.click(screen.getByRole('button', { name: /Lưu từ vựng/ }))

    expect(confirmDialog).toHaveBeenCalledWith(
      expect.stringContaining('Apple'),
      expect.stringContaining('quả táo'),
      expect.objectContaining({ okLabel: 'Vẫn thêm' }),
    )
    expect(addWord).not.toHaveBeenCalled()
    words = []
    confirmAnswer = true
  })

  it('thêm từ đã có sẵn nhưng người dùng chọn "Vẫn thêm" thì vẫn thêm', async () => {
    words = [{ id: 'w1', word: 'apple', meaning: 'quả táo' }]
    confirmAnswer = true
    addWord.mockClear()
    const user = userEvent.setup()
    render(<AddWordPanel />)
    await user.type(screen.getByLabelText(/Từ tiếng Anh/), 'apple')
    await user.type(screen.getByLabelText(/Nghĩa tiếng Việt/), 'quả táo mới')
    await user.click(screen.getByRole('button', { name: /Lưu từ vựng/ }))
    expect(addWord).toHaveBeenCalled()
    words = []
  })

  it('dán đoạn văn: chọn từ rồi thêm lần lượt, mỗi từ kèm câu chứa nó làm ví dụ', async () => {
    words = [{ id: 'w1', word: 'company', meaning: 'công ty' }] // từ đã có → không hiện lại
    // Đặt lại hẳn mock: test "chống lưu trùng" ở trên để lại một implementation trả về promise
    // không bao giờ resolve, dùng tiếp sẽ treo ở bước lưu.
    addWord.mockReset()
    addWord.mockResolvedValue({ id: 'w-moi', word: 'mitigate' })
    const user = userEvent.setup()
    render(<AddWordPanel />)

    await user.click(screen.getByRole('tab', { name: 'Dán đoạn văn' }))
    await user.type(
      screen.getByLabelText(/Dán đoạn tiếng Anh/),
      'The company must mitigate the risk. Our team stayed resilient.',
    )

    // Từ chức năng và từ đã có đều bị lọc.
    expect(screen.queryByRole('button', { name: 'the' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'company' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'mitigate' }))
    await user.click(screen.getByRole('button', { name: 'resilient' }))
    await user.click(screen.getByRole('button', { name: /Thêm 2 từ đã chọn/ }))

    // Từ đầu tiên đã nằm sẵn trong form, kèm đúng câu của nó.
    expect(screen.getByLabelText(/Từ tiếng Anh/)).toHaveValue('mitigate')
    expect(screen.getByLabelText(/Câu ví dụ/)).toHaveValue('The company must mitigate the risk.')
    expect(screen.getByText(/Còn 1 từ nữa/)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/Nghĩa tiếng Việt/), 'giảm nhẹ')
    await user.click(screen.getByRole('button', { name: /Lưu từ vựng/ }))

    // Lưu xong thì tự nạp từ kế tiếp, không bắt quay lại chọn. (Phần sau `await addWord` chạy
    // ngoài act() nên phải chờ React vẽ lại.)
    expect(addWord).toHaveBeenCalledWith(expect.objectContaining({ word: 'mitigate', meaning: 'giảm nhẹ' }))
    await waitFor(() => expect(screen.getByLabelText(/Từ tiếng Anh/)).toHaveValue('resilient'))
    expect(screen.getByLabelText(/Câu ví dụ/)).toHaveValue('Our team stayed resilient.')
    words = []
  })

  it('dán đoạn văn: bỏ qua từ đang nhập thì nhảy sang từ kế tiếp', async () => {
    words = []
    const user = userEvent.setup()
    render(<AddWordPanel />)
    await user.click(screen.getByRole('tab', { name: 'Dán đoạn văn' }))
    await user.type(screen.getByLabelText(/Dán đoạn tiếng Anh/), 'Alpha word here. Beta word there.')
    await user.click(screen.getByRole('button', { name: 'alpha' }))
    await user.click(screen.getByRole('button', { name: 'beta' }))
    await user.click(screen.getByRole('button', { name: /Thêm 2 từ đã chọn/ }))

    expect(screen.getByLabelText(/Từ tiếng Anh/)).toHaveValue('alpha')
    await user.click(screen.getByRole('button', { name: 'Bỏ qua từ này' }))
    expect(screen.getByLabelText(/Từ tiếng Anh/)).toHaveValue('beta')
  })

  it('chia sẻ MỘT TỪ từ app khác: điền sẵn vào ô "Từ tiếng Anh" và dọn tham số khỏi URL', () => {
    words = []
    window.history.replaceState(null, '', '/add?text=resilient')
    render(<AddWordPanel />)
    expect(screen.getByLabelText(/Từ tiếng Anh/)).toHaveValue('resilient')
    expect(window.location.search).toBe('')
    window.history.replaceState(null, '', '/')
  })

  it('chia sẻ CẢ ĐOẠN: mở thẳng tab "Dán đoạn văn" với nội dung đã sẵn ở đó', () => {
    words = []
    window.history.replaceState(null, '', '/add?text=The%20team%20stayed%20resilient%20today')
    render(<AddWordPanel />)
    expect(screen.getByLabelText(/Dán đoạn tiếng Anh/)).toHaveValue('The team stayed resilient today')
    expect(screen.getByRole('button', { name: 'resilient' })).toBeInTheDocument()
    window.history.replaceState(null, '', '/')
  })

  it('đang sửa 1 từ thì nạp sẵn dữ liệu vào form và đổi nút thành "Cập nhật"', () => {
    const editingWord = {
      id: 'w9',
      word: 'ubiquitous',
      meaning: 'phổ biến',
      example: '',
      ipa: '',
      audio_url: '',
      deck_id: null,
      tags: [],
    }
    render(<AddWordPanel editingWord={editingWord} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    expect(screen.getByLabelText('Từ tiếng Anh')).toHaveValue('ubiquitous')
    expect(screen.getByLabelText('Nghĩa tiếng Việt')).toHaveValue('phổ biến')
    expect(screen.getByRole('button', { name: 'Cập nhật' })).toBeInTheDocument()
  })

  it('tab "Thêm hàng loạt" đổi sang form dán nhiều từ; đang sửa 1 từ thì không hiện hàng tab', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    expect(screen.getByRole('tab', { name: 'Từng từ' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('tab', { name: 'Hàng loạt' }))
    expect(screen.getByRole('tab', { name: 'Hàng loạt' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Danh sách từ (mỗi dòng 1 từ)')).toBeInTheDocument()
    expect(screen.queryByLabelText('Từ tiếng Anh')).not.toBeInTheDocument()
    unmount()

    const editingWord = { id: 'w9', word: 'ubiquitous', meaning: 'phổ biến', deck_id: null, tags: [] }
    render(<AddWordPanel editingWord={editingWord} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Từ tiếng Anh')).toHaveValue('ubiquitous')
  })

  it('đang có nội dung dán dở ở "Thêm hàng loạt": chuyển tab phải qua xác nhận rồi mới đổi', async () => {
    const user = userEvent.setup()
    render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    await user.click(screen.getByRole('tab', { name: 'Hàng loạt' }))
    await user.type(screen.getByLabelText('Danh sách từ (mỗi dòng 1 từ)'), 'apple - quả táo')
    expect(screen.getByRole('button', { name: 'Lưu 1 từ' })).toBeEnabled()
    await user.click(screen.getByRole('tab', { name: 'Từng từ' }))
    // useConfirm được mock luôn "đồng ý" — sau khi xác nhận xong mới sang form thêm từng từ.
    expect(await screen.findByLabelText('Từ tiếng Anh')).toBeInTheDocument()
  })

  it.each([
    ['not_found', 'Không tìm thấy từ này trong từ điển tự động — nhập tay nhé.'],
    ['offline', 'Đang mất mạng nên chưa tra được — nhập tay, hoặc tra lại khi có mạng.'],
    ['timeout', 'Từ điển tự động không trả lời kịp. Bấm Tra cứu lần nữa, hoặc nhập tay.'],
    ['unavailable', 'Từ điển tự động đang trục trặc. Thử lại sau, hoặc nhập tay nhé.'],
  ])('tra cứu hỏng vì %s → báo đúng lý do, nút Tra cứu bấm lại được, vẫn nhập tay được', async (reason, message) => {
    const { LookupError } = await import('../lib/dictionary')
    dictLookup.mockReset()
    dictLookup.mockRejectedValue(new LookupError(reason))
    const user = userEvent.setup()
    render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    await user.type(screen.getByLabelText('Từ tiếng Anh'), 'resilient')
    await user.click(screen.getByRole('button', { name: 'Tra cứu' }))
    expect(await screen.findByRole('status')).toHaveTextContent(message)
    expect(screen.getByRole('button', { name: 'Tra cứu' })).toBeEnabled()
    await user.type(screen.getByLabelText('Nghĩa tiếng Việt'), 'kiên cường')
    expect(screen.getByLabelText('Nghĩa tiếng Việt')).toHaveValue('kiên cường')
  })

  it('thêm nhanh: mặc định chỉ hiện từ + nghĩa + chủ đề, phần chi tiết thu gọn; đang sửa thì mở sẵn', () => {
    const { container, unmount } = render(
      <AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />,
    )
    expect(screen.getByLabelText('Chủ đề con')).toBeVisible()
    expect(container.querySelector('details')).not.toHaveAttribute('open')
    unmount()
    const editingWord = { id: 'w9', word: 'ubiquitous', meaning: 'phổ biến', example: 'x', deck_id: null, tags: [] }
    const r = render(<AddWordPanel editingWord={editingWord} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    expect(r.container.querySelector('details')).toHaveAttribute('open')
  })

  it('rời ô "Từ" là tự tra cứu một lần, điền phiên âm/ví dụ và báo số mục chi tiết đã điền', async () => {
    dictLookup.mockReset()
    dictLookup.mockResolvedValue({
      word: 'resilient',
      ipa: '/rɪˈzɪliənt/',
      example: 'She is resilient.',
      englishDefinition: 'able to recover',
    })
    const user = userEvent.setup()
    render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    await user.type(screen.getByLabelText('Từ tiếng Anh'), 'resilient')
    await user.click(screen.getByLabelText('Nghĩa tiếng Việt'))
    await waitFor(() => expect(screen.getByLabelText('Phiên âm (IPA)')).toHaveValue('/rɪˈzɪliənt/'))
    expect(screen.getByLabelText(/Câu ví dụ/)).toHaveValue('She is resilient.')
    expect(screen.getByLabelText('Nghĩa tiếng Việt')).toHaveAttribute('placeholder', 'ví dụ: kiên cường, có sức bật')
    expect(screen.getByLabelText('Nghĩa tiếng Anh (không bắt buộc)')).toHaveValue('able to recover')
    expect(screen.getByText(/đã điền 2 mục/)).toBeInTheDocument()
    // Quay lại rồi rời ô lần nữa với cùng từ → không tra lại.
    await user.click(screen.getByLabelText('Từ tiếng Anh'))
    await user.click(screen.getByLabelText('Nghĩa tiếng Việt'))
    expect(dictLookup).toHaveBeenCalledTimes(1)
  })

  it('từ loại: tra cứu tự chọn sẵn, bấm để bật/tắt, lưu gửi mã theo thứ tự chuẩn', async () => {
    dictLookup.mockReset()
    dictLookup.mockResolvedValue({ word: 'fast', pos: ['adverb'] })
    addWord.mockReset()
    addWord.mockResolvedValue({ id: 'w1' })
    words = []
    const user = userEvent.setup()
    render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    await user.type(screen.getByLabelText('Từ tiếng Anh'), 'fast')
    await user.click(screen.getByRole('button', { name: 'Tra cứu' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'trạng từ' })).toHaveAttribute('aria-pressed', 'true'),
    )
    await user.click(screen.getByRole('button', { name: 'tính từ' }))
    // Loại hiếm nằm sau nút "Loại khác".
    expect(screen.queryByRole('button', { name: 'thành ngữ' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '+ Loại khác' }))
    await user.click(screen.getByRole('button', { name: 'thành ngữ' }))
    await user.click(screen.getByRole('button', { name: 'thành ngữ' })) // bấm lại = bỏ chọn
    await user.type(screen.getByLabelText('Nghĩa tiếng Việt'), 'nhanh')
    await user.click(screen.getByRole('button', { name: 'Lưu từ vựng' }))
    expect(addWord).toHaveBeenCalledWith(expect.objectContaining({ word: 'fast', pos: ['adjective', 'adverb'] }))
  })

  it('tra cứu KHÔNG ghi đè từ loại người học đã tự chọn', async () => {
    dictLookup.mockReset()
    dictLookup.mockResolvedValue({ word: 'run', pos: ['verb', 'noun'] })
    const user = userEvent.setup()
    render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'danh từ' }))
    await user.type(screen.getByLabelText('Từ tiếng Anh'), 'run')
    await user.click(screen.getByRole('button', { name: 'Tra cứu' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/run/))
    expect(screen.getByRole('button', { name: 'danh từ' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'động từ' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('sửa từ đã có loại hiếm: danh sách đầy đủ mở sẵn để thấy lựa chọn', () => {
    const editingWord = { id: 'w9', word: 'give up', meaning: 'từ bỏ', deck_id: null, tags: [], pos: ['phrasal_verb'] }
    render(<AddWordPanel editingWord={editingWord} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'cụm động từ' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('bấm thẳng nút Tra cứu từ ô "Từ" chỉ tra một lần (không tra thêm vì rời ô)', async () => {
    dictLookup.mockReset()
    dictLookup.mockResolvedValue({ word: 'apple' })
    const user = userEvent.setup()
    render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={vi.fn()} />)
    await user.type(screen.getByLabelText('Từ tiếng Anh'), 'apple')
    await user.click(screen.getByRole('button', { name: 'Tra cứu' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/apple/))
    expect(dictLookup).toHaveBeenCalledTimes(1)
  })

  it('lưu xong giữ chủ đề vừa chọn và đưa con trỏ về ô "Từ" để gõ từ tiếp theo', async () => {
    addWord.mockReset()
    addWord.mockResolvedValue({ id: 'w1' })
    dictLookup.mockReset()
    dictLookup.mockRejectedValue(new Error('x'))
    words = []
    const onDirtyChange = vi.fn()
    const user = userEvent.setup()
    render(<AddWordPanel editingWord={null} onDoneEditing={vi.fn()} onDirtyChange={onDirtyChange} />)
    await user.selectOptions(screen.getByLabelText('Chủ đề con'), 'd1')
    await user.type(screen.getByLabelText('Từ tiếng Anh'), 'apple')
    await user.type(screen.getByLabelText('Nghĩa tiếng Việt'), 'quả táo')
    await user.click(screen.getByRole('button', { name: 'Lưu từ vựng' }))
    await waitFor(() => expect(screen.getByLabelText('Từ tiếng Anh')).toHaveValue(''))
    expect(addWord).toHaveBeenCalledWith(expect.objectContaining({ word: 'apple', deck_id: 'd1' }))
    expect(screen.getByLabelText('Chủ đề con')).toHaveValue('d1')
    expect(screen.getByLabelText('Từ tiếng Anh')).toHaveFocus()
    // Chủ đề giữ lại không tính là "chưa lưu" — rời tab không bị hỏi xác nhận.
    expect(onDirtyChange).toHaveBeenLastCalledWith(false)
  })
})

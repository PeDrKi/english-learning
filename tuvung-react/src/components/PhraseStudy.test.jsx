import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PhraseStudy from './PhraseStudy'
import { duePhraseIds } from '../lib/phraseQueue'

const gradePhrase = vi.fn(async () => true)
const DAY = 86400000
let phrases = []
vi.mock('../contexts/usePhrases', () => ({ usePhrases: () => ({ phrases, gradePhrase }) }))

const phrase = (id, extra = {}) => ({
  id,
  phrase: `Phrase ${id}`,
  meaning: `Nghĩa ${id}`,
  usage_context: '',
  example: '',
  due_at: new Date(Date.now() - DAY).toISOString(),
  ease_factor: 2.5,
  interval_days: 0,
  repetitions: 0,
  ...extra,
})

describe('duePhraseIds', () => {
  it('chỉ lấy câu đã đến hạn, cũ hạn nhất trước', () => {
    const list = [
      phrase('moi', { due_at: new Date(Date.now() + DAY).toISOString() }),
      phrase('cu', { due_at: new Date(Date.now() - 3 * DAY).toISOString() }),
      phrase('vua', { due_at: new Date(Date.now() - DAY).toISOString() }),
    ]
    expect(duePhraseIds(list)).toEqual(['cu', 'vua'])
  })

  it('câu chưa có due_at (dữ liệu cũ trước migration) vẫn vào hàng đợi', () => {
    expect(duePhraseIds([phrase('x', { due_at: null })])).toEqual(['x'])
  })

  it('mỗi phiên tối đa 10 câu', () => {
    expect(duePhraseIds(Array.from({ length: 25 }, (_, i) => phrase(`p${i}`)))).toHaveLength(10)
  })
})

describe('PhraseStudy', () => {
  it('hiện nghĩa trước, lật ra mới thấy câu tiếng Anh', async () => {
    phrases = [phrase('a')]
    const user = userEvent.setup()
    render(<PhraseStudy onBack={() => {}} />)

    expect(screen.getByText('Nghĩa a')).toBeInTheDocument()
    expect(screen.queryByText('Phrase a')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Xem câu' }))
    expect(screen.getByText('Phrase a')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tốt/ })).toBeInTheDocument()
  })

  it('chấm "Tốt" lưu tiến trình SRS rồi sang câu kế tiếp', async () => {
    phrases = [phrase('a'), phrase('b', { due_at: new Date(Date.now()).toISOString() })]
    gradePhrase.mockClear()
    const user = userEvent.setup()
    render(<PhraseStudy onBack={() => {}} />)

    await user.click(screen.getByRole('button', { name: 'Xem câu' }))
    await user.click(screen.getByRole('button', { name: /Tốt/ }))

    await waitFor(() => expect(gradePhrase).toHaveBeenCalled())
    const [id, fields] = gradePhrase.mock.calls[0]
    expect(id).toBe('a')
    expect(fields).toMatchObject({ quality: 2, repetitions: 1 })
    expect(new Date(fields.due_at).getTime()).toBeGreaterThan(Date.now())
    // Câu kế tiếp hiện ra, và lại ở trạng thái CHƯA lật.
    await waitFor(() => expect(screen.getByText('Nghĩa b')).toBeInTheDocument())
    expect(screen.queryByText('Phrase b')).not.toBeInTheDocument()
  })

  it('chấm "Quên" đưa câu đó quay lại cuối hàng đợi của phiên', async () => {
    phrases = [phrase('a'), phrase('b')]
    const user = userEvent.setup()
    render(<PhraseStudy onBack={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Xem câu' }))
    await user.click(screen.getByRole('button', { name: /Quên/ }))

    await waitFor(() => expect(screen.getByText('Nghĩa b')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Xem câu' }))
    await user.click(screen.getByRole('button', { name: /Tốt/ }))
    // "a" quay lại chứ không bị bỏ qua.
    await waitFor(() => expect(screen.getByText('Nghĩa a')).toBeInTheDocument())
  })

  it('không có câu nào đến hạn: nói rõ và cho quay về danh sách', async () => {
    phrases = [phrase('a', { due_at: new Date(Date.now() + DAY).toISOString() })]
    const onBack = vi.fn()
    const user = userEvent.setup()
    render(<PhraseStudy onBack={onBack} />)

    expect(screen.getByText('Chưa có câu nào đến hạn')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Về danh sách' }))
    expect(onBack).toHaveBeenCalled()
  })
})

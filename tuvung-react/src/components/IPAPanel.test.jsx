import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from '../i18n'
import IPAPanel from './IPAPanel'

const speakWord = vi.fn()
vi.mock('../lib/dictionary', () => ({ speakWord: (...args) => speakWord(...args) }))

const toast = vi.fn()
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

const decks = [{ id: 'd1', name: 'Deck A', color: '#111' }]
// 4 từ đều có ipa + đủ khác nhau về word/ipa để luôn build được 4 lựa chọn không trùng.
const wordsWithIpa4 = [
  { id: 'w1', word: 'apple', meaning: 'quả táo', ipa: '/ˈæpəl/', deck_id: 'd1', tags: [] },
  { id: 'w2', word: 'banana', meaning: 'quả chuối', ipa: '/bəˈnɑːnə/', deck_id: 'd1', tags: [] },
  { id: 'w3', word: 'cat', meaning: 'con mèo', ipa: '/kæt/', deck_id: 'd1', tags: [] },
  { id: 'w4', word: 'dog', meaning: 'con chó', ipa: '/dɒɡ/', deck_id: 'd1', tags: [] },
]
const wordNoIpa = { id: 'w5', word: 'run', meaning: 'chạy', ipa: '', deck_id: 'd1', tags: [] }

let dataMock = { decks, words: wordsWithIpa4 }
vi.mock('../contexts/useData', () => ({ useData: () => dataMock }))

async function goToView(user, label) {
  await user.click(screen.getByRole('tab', { name: new RegExp(label) }))
}

// 4 nút đáp án nằm trong 1 nhóm có nhãn — tách khỏi các nút khác trên màn (nghe phát âm, câu tiếp).
function getOptions() {
  return within(screen.getByRole('group', { name: 'Các lựa chọn trả lời' })).getAllByRole('button')
}

describe('IPAPanel — điều hướng 3 mục', () => {
  it('mặc định mở mục "Bảng IPA", hiện cả 2 nhóm Nguyên âm/Phụ âm', () => {
    dataMock = { decks, words: wordsWithIpa4 }
    render(<IPAPanel />)
    expect(screen.getByRole('tab', { name: /Bảng IPA/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Nguyên âm')).toBeInTheDocument()
    expect(screen.getByText('Phụ âm')).toBeInTheDocument()
  })

  it('bấm vào 1 ô ký hiệu IPA sẽ gọi speakWord với từ ví dụ (không phải ký hiệu thô)', async () => {
    dataMock = { decks, words: wordsWithIpa4 }
    const user = userEvent.setup()
    render(<IPAPanel />)
    await user.click(screen.getByRole('button', { name: /Nghe ví dụ cho âm iː: see/ }))
    expect(speakWord).toHaveBeenCalledWith('see', null, { lang: 'en-GB' }) // bảng IPA theo Anh-Anh → giọng đọc cũng Anh-Anh
  })
})

describe('IPAPanel — Xem từ', () => {
  it('không có từ nào có ipa: hiện empty state với nút sang tab Thêm từ', async () => {
    dataMock = { decks, words: [wordNoIpa] }
    const onSelectTab = vi.fn()
    const user = userEvent.setup()
    render(<IPAPanel onSelectTab={onSelectTab} />)
    await goToView(user, 'Xem từ')
    expect(screen.getByText('Chưa có từ nào có sẵn IPA')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '+ Thêm từ' }))
    expect(onSelectTab).toHaveBeenCalledWith('add')
  })

  it('có từ có ipa: liệt kê đúng từ/ipa/nghĩa, từ thiếu ipa không xuất hiện', async () => {
    dataMock = { decks, words: [...wordsWithIpa4, wordNoIpa] }
    const user = userEvent.setup()
    render(<IPAPanel />)
    await goToView(user, 'Xem từ')
    expect(screen.getByText('apple')).toBeInTheDocument()
    expect(screen.getByText('/ˈæpəl/')).toBeInTheDocument()
    expect(screen.queryByText('run')).not.toBeInTheDocument()
  })

  it('bấm nút loa ở 1 dòng từ sẽ gọi speakWord đúng từ đó', async () => {
    dataMock = { decks, words: wordsWithIpa4 }
    const user = userEvent.setup()
    render(<IPAPanel />)
    await goToView(user, 'Xem từ')
    await user.click(screen.getByRole('button', { name: 'Nghe phát âm apple' }))
    expect(speakWord).toHaveBeenCalledWith('apple', undefined)
  })
})

describe('IPAPanel — Luyện tập', () => {
  it('chưa đủ 4 từ có ipa: hiện empty state, không cho vào màn thiết lập', async () => {
    dataMock = { decks, words: wordsWithIpa4.slice(0, 2) }
    const user = userEvent.setup()
    render(<IPAPanel />)
    await goToView(user, 'Luyện tập')
    expect(screen.getByText('Cần ít nhất 4 từ có sẵn IPA để luyện tập')).toBeInTheDocument()
  })

  it('chiều "Từ → IPA": câu hỏi hiện từ tiếng Anh, 4 lựa chọn là IPA, chọn xong tô đúng/sai', async () => {
    dataMock = { decks, words: wordsWithIpa4 }
    const user = userEvent.setup()
    render(<IPAPanel />)
    await goToView(user, 'Luyện tập')
    await user.click(screen.getByRole('button', { name: 'Từ → IPA' }))
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))

    expect(screen.getByText('Câu 1 / 4')).toBeInTheDocument()
    const options = getOptions()
    expect(options).toHaveLength(4)
    const texts = options.map((o) => o.textContent)
    expect(new Set(texts).size).toBe(4)

    await user.click(options[0])
    // Đúng 1 đáp án được đánh dấu đúng (bằng chữ cho trình đọc màn hình + icon, không chỉ bằng màu).
    const after = getOptions()
    expect(after).toHaveLength(4)
    const correct = after.filter((b) => /— đáp án đúng$/.test(b.textContent))
    expect(correct).toHaveLength(1)
    expect(correct[0].querySelector('svg')).not.toBeNull()
    const wrong = after.filter((b) => /— bạn đã chọn, không đúng$/.test(b.textContent))
    if (correct[0] !== after[0]) {
      expect(wrong).toEqual([after[0]])
      expect(after[0].querySelector('svg')).not.toBeNull()
    } else {
      expect(wrong).toHaveLength(0)
    }
    after.forEach((b) => expect(b).toBeDisabled())
    expect(screen.getByRole('button', { name: /Câu tiếp →|Xem kết quả/ })).toBeInTheDocument()
  })

  it('chiều "IPA → Từ": câu hỏi hiện ký hiệu IPA, chọn xong mới hiện nút nghe từ đúng', async () => {
    dataMock = { decks, words: wordsWithIpa4 }
    const user = userEvent.setup()
    render(<IPAPanel />)
    await goToView(user, 'Luyện tập')
    await user.click(screen.getByRole('button', { name: 'IPA → Từ' }))
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))

    // Trước khi trả lời: KHÔNG có nút nghe (sẽ lộ đáp án).
    expect(screen.queryByRole('button', { name: 'Nghe từ đúng' })).not.toBeInTheDocument()
    await user.click(getOptions()[0])
    expect(screen.getByRole('button', { name: 'Nghe từ đúng' })).toBeInTheDocument()
  })

  it('làm hết toàn bộ câu hỏi → hiện màn kết quả có điểm số và % đúng', async () => {
    dataMock = { decks, words: wordsWithIpa4 }
    const user = userEvent.setup()
    render(<IPAPanel />)
    await goToView(user, 'Luyện tập')
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
    for (let i = 0; i < 10; i++) {
      const nextBtn = screen.queryByRole('button', { name: /Câu tiếp →|Xem kết quả/ })
      if (!nextBtn) {
        await user.click(getOptions()[0])
      } else {
        await user.click(nextBtn)
      }
      if (screen.queryByText('Kết quả')) break
    }
    expect(screen.getByText('Kết quả')).toBeInTheDocument()
    expect(screen.getByText(/% chính xác/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Làm lại' })).toBeInTheDocument()
  })

  it('bộ lọc chủ đề/nhãn còn dưới 4 từ có ipa: báo lỗi bằng toast, không chuyển màn', async () => {
    const decks2 = [
      { id: 'd1', name: 'Deck A', color: '#111' },
      { id: 'd2', name: 'Deck B', color: '#222' },
    ]
    // Tổng cộng 5 từ có ipa (đủ qua cổng kiểm tra "ít nhất 4 từ" để vào được màn thiết lập),
    // nhưng lọc riêng theo Deck B chỉ còn 1 từ — không đủ 4 để thực sự bắt đầu.
    const extraWordD2 = { id: 'w9', word: 'egg', meaning: 'quả trứng', ipa: '/eɡ/', deck_id: 'd2', tags: [] }
    dataMock = { decks: decks2, words: [...wordsWithIpa4, extraWordD2] }
    const user = userEvent.setup()
    render(<IPAPanel />)
    await goToView(user, 'Luyện tập')
    await user.selectOptions(screen.getByLabelText('Chủ đề'), 'd2')
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
    expect(toast).toHaveBeenCalledWith('Bộ lọc này chưa đủ 4 từ có IPA để luyện tập.', 'error')
    expect(screen.queryByText('Câu 1')).not.toBeInTheDocument()
  })
})

describe('IPAPanel — tiếng Anh', () => {
  it('hiển thị tiếng Anh khi đổi ngôn ngữ (kể cả số nhiều)', async () => {
    await i18n.changeLanguage('en')
    dataMock = { decks, words: wordsWithIpa4 }
    const user = userEvent.setup()
    render(<IPAPanel />)
    expect(screen.getByRole('tab', { name: /IPA chart/ })).toBeInTheDocument()
    expect(screen.getByText('Vowels')).toBeInTheDocument()
    // Phân loại nguyên âm (dữ liệu trong lib/ipaReference.js) cũng theo ngôn ngữ.
    expect(screen.getByRole('button', { name: /sound iː: see/ })).toHaveAttribute('title', 'Monophthong')

    await goToView(user, 'Practice')
    expect(screen.getByRole('button', { name: '5 questions' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByText('Question 1 of 4')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Answer options' })).toBeInTheDocument()
  })

  it('phân trang ở "Xem từ" dùng đúng số ít/số nhiều tiếng Anh', async () => {
    await i18n.changeLanguage('en')
    const many = Array.from({ length: 21 }, (_, i) => ({
      id: `m${i}`,
      word: `word${i}`,
      meaning: 'nghĩa',
      ipa: `/w${i}/`,
      deck_id: 'd1',
      tags: [],
    }))
    dataMock = { decks, words: many }
    const user = userEvent.setup()
    render(<IPAPanel />)
    await goToView(user, 'Browse words')
    expect(screen.getByText('Page 1/2 · 21 words')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play pronunciation of word0' })).toBeInTheDocument()
  })
})

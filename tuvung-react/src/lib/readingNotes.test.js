import { describe, expect, it } from 'vitest'
import {
  cleanSelection,
  highlightSegments,
  markUnknownWords,
  readingLabel,
  sentenceAround,
  splitParagraphs,
} from './readingNotes'

describe('sentenceAround', () => {
  const text = 'I woke up early. Then I took off my coat! Was it cold?\nB: Not really.'
  it('lấy đúng câu chứa đoạn bôi đen', () => {
    const at = text.indexOf('took off')
    expect(sentenceAround(text, at, at + 8)).toBe('Then I took off my coat!')
    expect(sentenceAround(text, 0, 4)).toBe('I woke up early.')
    expect(sentenceAround(text, text.indexOf('cold'))).toBe('Was it cold?')
  })
  it('hội thoại: xuống dòng là ranh giới lượt lời', () => {
    expect(sentenceAround(text, text.indexOf('Not'))).toBe('B: Not really.')
  })
  it('không có dấu câu → cả đoạn; văn bản trống → chuỗi rỗng', () => {
    expect(sentenceAround('no punctuation here', 3)).toBe('no punctuation here')
    expect(sentenceAround('', 0)).toBe('')
  })
})

describe('cleanSelection', () => {
  it('gộp khoảng trắng, bỏ dấu câu và ngoặc dính hai đầu', () => {
    expect(cleanSelection('  "take\n off,"  ')).toBe('take off')
    expect(cleanSelection('(used to)')).toBe('used to')
    expect(cleanSelection("isn't it?")).toBe("isn't it?")
  })
})

describe('highlightSegments', () => {
  const n = (id, text) => ({ id, text })
  it('ghép lại đúng văn bản gốc, đánh dấu chỗ khớp không phân biệt hoa/thường', () => {
    const text = 'Take off your shoes. They take off at noon.'
    const segs = highlightSegments(text, [n('a', 'take off')])
    expect(segs.map((s) => s.text).join('')).toBe(text)
    expect(segs.filter((s) => s.note).map((s) => s.text)).toEqual(['Take off', 'take off'])
  })
  it('cụm dài thắng từ ngắn; từ đơn chỉ khớp nguyên từ', () => {
    const segs = highlightSegments('Start the art: take off.', [n('w', 'take'), n('p', 'take off'), n('x', 'art')])
    expect(segs.filter((s) => s.note).map((s) => [s.text, s.note.id])).toEqual([
      ['art', 'x'],
      ['take off', 'p'],
    ])
  })
  it('ký tự đặc biệt trong ghi chú không làm hỏng biểu thức', () => {
    expect(highlightSegments('a (b) c', [n('q', '(b)')]).find((s) => s.note).text).toBe('(b)')
  })
})

describe('readingLabel', () => {
  it('ưu tiên tiêu đề, rồi đầu văn bản, rồi chữ mặc định', () => {
    expect(readingLabel({ title: ' Bài 1 ', content: 'x' }, 'Mới')).toBe('Bài 1')
    expect(readingLabel({ title: '', content: 'Hello\nworld' }, 'Mới')).toBe('Hello world')
    expect(readingLabel({ title: '', content: '' }, 'Mới')).toBe('Mới')
  })
})

describe('splitParagraphs', () => {
  it('tách theo dòng trống, giữ vị trí gốc, bỏ đoạn rỗng', () => {
    const text = 'One.\nStill one.\n\n  \nTwo.\n\n'
    const parts = splitParagraphs(text)
    expect(parts.map((p) => p.text)).toEqual(['One.\nStill one.', 'Two.'])
    for (const p of parts) expect(text.slice(p.start, p.start + p.text.length)).toBe(p.text)
    expect(splitParagraphs('')).toEqual([])
  })
})

describe('markUnknownWords', () => {
  it('tách từ chưa biết khỏi khúc thường, không đụng khúc ghi chú', () => {
    const note = { id: 'n', type: 'word', text: 'cat' }
    const segs = markUnknownWords(highlightSegments('The cat sat on a mat.', [note]), new Set(['sat', 'mat', 'cat']))
    expect(segs.filter((x) => x.unknown).map((x) => x.text)).toEqual(['sat', 'mat'])
    expect(segs.find((x) => x.note).text).toBe('cat')
    expect(segs.map((x) => x.text).join('')).toBe('The cat sat on a mat.')
    for (const x of segs) expect('The cat sat on a mat.'.slice(x.start, x.start + x.text.length)).toBe(x.text)
  })
})

import { describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { POS_CODES, formatPos, sanitizePos, toPosCode } from './partsOfSpeech'
import vi from '../locales/vi/words'
import en from '../locales/en/words'

describe('partsOfSpeech', () => {
  it('mọi mã đều có tên hiển thị ở cả 2 ngôn ngữ', () => {
    for (const code of POS_CODES) {
      expect(vi.pos[code]).toBeTruthy()
      expect(en.pos[code]).toBeTruthy()
    }
  })

  it('nhận mã, tên tiếng Anh, viết tắt và tên tiếng Việt', () => {
    expect(toPosCode('noun')).toBe('noun')
    expect(toPosCode(' Phrasal Verb ')).toBe('phrasal_verb')
    expect(toPosCode('adj.')).toBe('adjective')
    expect(toPosCode('Danh từ')).toBe('noun')
    expect(toPosCode('động từ khuyết thiếu')).toBe('modal')
    expect(toPosCode('xyz')).toBeNull()
  })

  it('làm sạch danh sách từ mảng hoặc chuỗi, bỏ trùng và tên lạ', () => {
    expect(sanitizePos('danh từ; v, noun ,lạ')).toEqual(['noun', 'verb'])
    expect(sanitizePos(['adverb', 'adjective', 'adverb', 42])).toEqual(['adverb', 'adjective'])
    expect(sanitizePos('')).toEqual([])
    expect(sanitizePos(undefined)).toEqual([])
  })

  it('hiện theo thứ tự chuẩn và theo ngôn ngữ giao diện', async () => {
    await i18n.changeLanguage('vi')
    expect(formatPos(['verb', 'noun'])).toBe('danh từ · động từ')
    await i18n.changeLanguage('en')
    expect(formatPos(['modal'])).toBe('modal verb')
    expect(formatPos([])).toBe('')
    await i18n.changeLanguage('vi')
  })
})

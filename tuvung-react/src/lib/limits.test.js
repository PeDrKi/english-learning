import { describe, expect, it } from 'vitest'
import { LIMITS, chunk, sanitizeAudioUrl, sanitizeTags, wordRowFitsLimits } from './limits'

describe('limits — khớp với kiểm tra dữ liệu ở BE', () => {
  it('sanitizeTags: bỏ trống/quá dài/không phải chuỗi/trùng (không phân biệt hoa thường), tối đa 30', () => {
    expect(sanitizeTags(['  Khó ', 'khó', '', 'x'.repeat(51), 42, 'thi cử'])).toEqual(['Khó', 'thi cử'])
    expect(sanitizeTags(Array.from({ length: 40 }, (_, i) => `t${i}`))).toHaveLength(LIMITS.tagsPerWord)
    expect(sanitizeTags(undefined)).toEqual([])
  })

  it('wordRowFitsLimits: phát hiện dòng vượt giới hạn', () => {
    const ok = { word: 'cat', meaning: 'mèo', example: '', ipa: '', audio_url: '' }
    expect(wordRowFitsLimits(ok)).toBe(true)
    expect(wordRowFitsLimits({ ...ok, word: 'x'.repeat(201) })).toBe(false)
    expect(wordRowFitsLimits({ ...ok, meaning: 'x'.repeat(1001) })).toBe(false)
  })

  it('chunk: chia lô đúng kích thước', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
    expect(chunk([], 3)).toEqual([])
  })

  it('sanitizeAudioUrl: chỉ giữ link http(s), các dạng khác thành chuỗi rỗng', () => {
    expect(sanitizeAudioUrl('  https://x.com/a.mp3 ')).toBe('https://x.com/a.mp3')
    expect(sanitizeAudioUrl('HTTP://x.com/a.mp3')).toBe('HTTP://x.com/a.mp3')
    for (const bad of ['javascript:alert(1)', 'data:audio/mp3;base64,AAA', '//x.com/a.mp3', 'a.mp3', '', null, 42]) {
      expect(sanitizeAudioUrl(bad)).toBe('')
    }
  })
})

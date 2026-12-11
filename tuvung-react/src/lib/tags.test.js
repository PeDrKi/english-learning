import { describe, expect, it } from 'vitest'
import { formatTagsInput, getAllTags, hasTag, parseTagsInput, toggleTag } from './tags.js'

describe('parseTagsInput', () => {
  it('splits on commas, trims, and drops empties', () => {
    expect(parseTagsInput(' khó nhớ ,  thi cử ,, ')).toEqual(['khó nhớ', 'thi cử'])
  })

  it('dedupes case-insensitively while keeping the first casing seen', () => {
    expect(parseTagsInput('Khó nhớ, khó NHỚ, khó nhớ')).toEqual(['Khó nhớ'])
  })

  it('returns [] for empty/undefined input', () => {
    expect(parseTagsInput('')).toEqual([])
    expect(parseTagsInput(undefined)).toEqual([])
  })
})

describe('formatTagsInput', () => {
  it('joins tags back into a comma-separated string', () => {
    expect(formatTagsInput(['khó nhớ', 'thi cử'])).toBe('khó nhớ, thi cử')
  })

  it('handles null/undefined as an empty list', () => {
    expect(formatTagsInput(null)).toBe('')
    expect(formatTagsInput(undefined)).toBe('')
  })
})

describe('getAllTags', () => {
  it('collects unique tags across words, case-insensitively, sorted alphabetically', () => {
    const words = [{ tags: ['Thi cử', 'khó nhớ'] }, { tags: ['THI CỬ'] }, { tags: [] }, {}]
    expect(getAllTags(words)).toEqual(['khó nhớ', 'Thi cử'])
  })

  it('returns [] when no word has tags', () => {
    expect(getAllTags([{ tags: [] }, {}])).toEqual([])
  })
})

describe('hasTag', () => {
  it('matches case-insensitively', () => {
    expect(hasTag(['Khó nhớ', 'thi cử'], 'khó NHỚ')).toBe(true)
    expect(hasTag(['thi cử'], 'khó nhớ')).toBe(false)
  })

  it('treats missing/undefined tags as an empty list', () => {
    expect(hasTag(undefined, 'khó nhớ')).toBe(false)
    expect(hasTag(null, 'khó nhớ')).toBe(false)
  })
})

describe('toggleTag', () => {
  it('adds the tag when not present', () => {
    expect(toggleTag(['thi cử'], 'khó nhớ')).toEqual(['thi cử', 'khó nhớ'])
  })

  it('removes the tag when present, matching case-insensitively', () => {
    expect(toggleTag(['Khó Nhớ', 'thi cử'], 'khó nhớ')).toEqual(['thi cử'])
  })

  it('starts from an empty list when tags is undefined', () => {
    expect(toggleTag(undefined, 'khó nhớ')).toEqual(['khó nhớ'])
  })

  it('does not mutate the original array', () => {
    const original = ['thi cử']
    toggleTag(original, 'khó nhớ')
    expect(original).toEqual(['thi cử'])
  })
})

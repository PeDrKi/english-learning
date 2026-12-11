import { describe, expect, it } from 'vitest'
import {
  answerInMistakes,
  collocationKey,
  exportCollocation,
  matchesSearch,
  parseCollocationRows,
  parseMistakes,
  upgradeLegacyKind,
  wrongForm,
  toPayload,
} from './collocations'

describe('parseMistakes', () => {
  it('tách theo dấu phẩy/chấm phẩy/xuống dòng, bỏ trống và trùng, tối đa 10 mục', () => {
    expect(parseMistakes('in, at; IN\n\n on ')).toEqual(['in', 'at', 'on'])
    expect(parseMistakes(Array.from({ length: 15 }, (_, i) => `m${i}`))).toHaveLength(10)
    expect(parseMistakes(undefined)).toEqual([])
  })
})

describe('toPayload', () => {
  const form = {
    kind: 'prepositional_verb',
    headword: ' rely ',
    answer: ' on ',
    pattern: '',
    pattern_group: 'không dùng cho giới từ',
    mistakes: 'in, at',
    meaning: ' dựa vào ',
    usage_context: '',
    example: ' You can rely on me. ',
    deck_id: '',
  }

  it('trim, điền cấu trúc mặc định "từ gốc + phần cần nhớ", bỏ nhóm mẫu với giới từ cố định', () => {
    expect(toPayload(form)).toEqual({
      kind: 'prepositional_verb',
      headword: 'rely',
      answer: 'on',
      pattern: 'rely on',
      pattern_group: '',
      mistakes: ['in', 'at'],
      meaning: 'dựa vào',
      usage_context: '',
      example: 'You can rely on me.',
      deck_id: null,
    })
  })

  it('giữ cấu trúc người dùng nhập; nhóm mẫu (chỉ dùng cho "Mẫu động từ" đã bỏ) luôn rỗng', () => {
    const p = toPayload({ ...form, kind: 'verb_noun', pattern: 'make a decision', pattern_group: 'V + O' })
    expect(p).toMatchObject({ pattern: 'make a decision', pattern_group: '' })
  })
})

it('answerInMistakes không phân biệt hoa/thường', () => {
  expect(answerInMistakes('On', ['in', 'ON'])).toBe(true)
  expect(answerInMistakes('on', ['in'])).toBe(false)
})

it('matchesSearch tìm trong cấu trúc, nghĩa, ví dụ', () => {
  const c = { pattern: 'rely on sb', headword: 'rely', meaning: 'dựa vào', example: 'Rely on me.' }
  expect(matchesSearch(c, 'DỰA')).toBe(true)
  expect(matchesSearch(c, 'me.')).toBe(true)
  expect(matchesSearch(c, 'suffer')).toBe(false)
  expect(matchesSearch(c, '  ')).toBe(true)
})

describe('sao lưu collocation', () => {
  const item = {
    id: 'c1',
    kind: 'verb_noun',
    headword: 'prevent',
    pattern: 'prevent sb from V-ing',
    answer: 'sb from V-ing',
    pattern_group: '',
    mistakes: ['sb to V'],
    meaning: 'ngăn ai làm gì',
    usage_context: '',
    example: 'Rain prevented us from going out.',
    deck_id: 'd1',
    repetitions: 4,
  }

  it('xuất theo tên chủ đề, không kèm id/tiến trình; đọc lại được nguyên vẹn', () => {
    const exported = exportCollocation(item, new Map([['d1', 'Travel']]))
    expect(exported.deck).toBe('Travel')
    expect(exported).not.toHaveProperty('id')
    expect(exported).not.toHaveProperty('repetitions')
    expect(parseCollocationRows([exported])).toEqual([exported])
  })

  it('bỏ dòng sai loại, thiếu trường bắt buộc, hoặc đáp án trùng dạng sai; file cũ không có mục này → []', () => {
    const ok = { kind: 'prepositional_verb', headword: 'rely', answer: 'on', meaning: 'dựa vào' }
    const rows = parseCollocationRows([
      ok,
      { ...ok, kind: 'phrase' },
      { ...ok, answer: '' },
      { ...ok, mistakes: ['ON'] },
      { ...ok, kind: 'verb_pattern' }, // "Mẫu động từ" đã bỏ
      null,
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ pattern: 'rely on', mistakes: [], deck: '' })
    expect(parseCollocationRows(undefined)).toEqual([])
  })

  it('khoá chống trùng: cùng loại + cùng cấu trúc, không phân biệt hoa/thường', () => {
    expect(collocationKey({ kind: 'prepositional_verb', pattern: 'Rely ON ' })).toBe(
      collocationKey({ kind: 'prepositional_verb', pattern: 'rely on' }),
    )
    expect(collocationKey({ kind: 'verb_noun', pattern: 'rely on' })).not.toBe(
      collocationKey({ kind: 'prepositional_verb', pattern: 'rely on' }),
    )
  })
})

describe('upgradeLegacyKind (file sao lưu cũ)', () => {
  it('dependent_prep chia theo dạng đầy đủ như migration 028', () => {
    expect(upgradeLegacyKind('dependent_prep', 'be interested in sth')).toBe('adjective_prep')
    expect(upgradeLegacyKind('dependent_prep', 'a reason for sth')).toBe('noun_prep')
    expect(upgradeLegacyKind('dependent_prep', 'rely on sb')).toBe('prepositional_verb')
    expect(upgradeLegacyKind('verb_pattern', 'be used to V-ing')).toBe('verb_pattern')
  })

  it('parseCollocationRows nhận file cũ', () => {
    const [row] = parseCollocationRows([{ kind: 'dependent_prep', headword: 'rely', answer: 'on', meaning: 'dựa vào' }])
    expect(row.kind).toBe('prepositional_verb')
  })
})

describe('wrongForm', () => {
  it('thay phần cần nhớ trong dạng đầy đủ bằng lỗi hay gặp', () => {
    expect(wrongForm({ headword: 'a decision', answer: 'make', pattern: 'make a decision' }, 'do')).toBe(
      'do a decision',
    )
    expect(wrongForm({ headword: 'rely', answer: 'on', pattern: 'rely on sb' }, 'in')).toBe('rely in sb')
    expect(wrongForm({ headword: 'rely', answer: 'on', pattern: '' }, 'in')).toBe('rely in')
  })
})

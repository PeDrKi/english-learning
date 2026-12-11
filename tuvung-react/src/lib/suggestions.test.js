import { describe, expect, it } from 'vitest'
import { buildProposed, diffRows } from './suggestions'

const current = { word: 'banana', meaning: 'nghĩa', meaning_en: '', example: '', ipa: '' }

describe('buildProposed', () => {
  it('đề xuất sửa: chỉ giữ trường khác bản hiện tại (đã trim); không đổi gì → null', () => {
    expect(buildProposed({ ...current, meaning: ' quả chuối ' }, current)).toEqual({ meaning: 'quả chuối' })
    expect(buildProposed({ ...current, meaning: 'nghĩa ' }, current)).toBeNull()
  })

  it('thêm từ: giữ các trường có nội dung', () => {
    expect(buildProposed({ word: 'mango', meaning: 'xoài', example: '' })).toEqual({ word: 'mango', meaning: 'xoài' })
  })
})

describe('diffRows', () => {
  it('sửa: so bản HIỆN TẠI với bản đề xuất (thấy cả khi từ đã đổi sau lúc đề xuất)', () => {
    const s = {
      kind: 'edit',
      base: current,
      current: { ...current, meaning: 'Bob tự sửa' },
      proposed: { meaning: 'quả chuối' },
    }
    expect(diffRows(s)).toEqual([{ field: 'meaning', before: 'Bob tự sửa', after: 'quả chuối' }])
  })

  it('thêm: chỉ cột đề xuất; xoá: chỉ cột hiện tại', () => {
    expect(diffRows({ kind: 'add', proposed: { word: 'mango', meaning: 'xoài' } })).toEqual([
      { field: 'word', before: '', after: 'mango' },
      { field: 'meaning', before: '', after: 'xoài' },
    ])
    expect(diffRows({ kind: 'delete', base: current, current })).toEqual([
      { field: 'word', before: 'banana', after: '' },
      { field: 'meaning', before: 'nghĩa', after: '' },
    ])
  })
})

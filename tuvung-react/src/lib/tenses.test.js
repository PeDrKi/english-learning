import { describe, expect, it } from 'vitest'
import { TENSES, TENSE_GROUPS } from './tenses'

describe('TENSES', () => {
  it('có đúng 12 thì, id không trùng nhau', () => {
    expect(TENSES).toHaveLength(12)
    expect(new Set(TENSES.map((t) => t.id)).size).toBe(12)
  })

  it('mỗi thì thuộc đúng 1 trong 3 nhóm khai báo ở TENSE_GROUPS', () => {
    const groupIds = TENSE_GROUPS.map((g) => g.id)
    expect(TENSES.every((t) => groupIds.includes(t.group))).toBe(true)
  })

  it('mỗi nhóm (Hiện tại/Quá khứ/Tương lai) có đúng 4 thì (Đơn/Tiếp diễn/HT/HT tiếp diễn)', () => {
    for (const g of TENSE_GROUPS) {
      expect(TENSES.filter((t) => t.group === g.id)).toHaveLength(4)
    }
  })

  it('mỗi thì có đủ 3 công thức (khẳng định/phủ định/nghi vấn), đều khác rỗng', () => {
    for (const t of TENSES) {
      expect(t.structure.aff.trim()).not.toBe('')
      expect(t.structure.neg.trim()).not.toBe('')
      expect(t.structure.q.trim()).not.toBe('')
    }
  })

  it('mỗi thì có ít nhất 1 gạch đầu dòng cách dùng và ít nhất 1 dấu hiệu nhận biết', () => {
    for (const t of TENSES) {
      expect(t.usage.length).toBeGreaterThan(0)
      expect(t.signals.length).toBeGreaterThan(0)
    }
  })

  it('example(word) luôn trả về đúng ngữ pháp và LUÔN chứa đúng từ được truyền vào — với bất kỳ từ nào (danh từ, tính từ...)', () => {
    for (const t of TENSES) {
      for (const word of ['apple', 'beautiful', 'run', 'happiness']) {
        const ex = t.example(word)
        expect(ex.aff).toContain(word)
        expect(ex.neg).toContain(word)
        expect(ex.q).toContain(word)
        // Câu nghi vấn luôn kết thúc bằng dấu hỏi.
        expect(ex.q.trim().endsWith('?')).toBe(true)
      }
    }
  })
})

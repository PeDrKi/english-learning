import { describe, expect, it } from 'vitest'
import { canAddWordToDeck, canManageDeck, canManageWord } from './permissions'

const G = 'g1'
const member = { roleByGroupId: new Map([[G, 'member']]), isSystemAdmin: false }
const admin = { roleByGroupId: new Map([[G, 'admin']]), isSystemAdmin: false }
const superAdmin = { roleByGroupId: new Map(), isSystemAdmin: true }
const personal = { id: 'd1', group_id: null }
const groupDeck = { id: 'd2', group_id: G }
const deckById = new Map([
  ['d1', personal],
  ['d2', groupDeck],
])

describe('permissions (gợi ý giao diện — khớp luật ở BE)', () => {
  it('chủ đề cá nhân: toàn quyền; chủ đề nhóm: chỉ trưởng nhóm/super admin quản lý', () => {
    expect(canManageDeck(personal, member)).toBe(true)
    expect(canManageDeck(groupDeck, member)).toBe(false)
    expect(canManageDeck(groupDeck, admin)).toBe(true)
    expect(canManageDeck(groupDeck, superAdmin)).toBe(true)
  })

  it('thành viên thêm được từ vào chủ đề nhóm', () => {
    expect(canAddWordToDeck(groupDeck, member)).toBe(true)
    expect(canAddWordToDeck(null, member)).toBe(true)
  })

  it('từ trong chủ đề nhóm: thành viên không sửa được, trưởng nhóm sửa được', () => {
    const w = { deck_id: 'd2' }
    expect(canManageWord(w, deckById, member)).toBe(false)
    expect(canManageWord(w, deckById, admin)).toBe(true)
  })

  it('từ cá nhân / chưa phân loại: sửa được', () => {
    expect(canManageWord({ deck_id: 'd1' }, deckById, member)).toBe(true)
    expect(canManageWord({ deck_id: null }, deckById, member)).toBe(true)
  })

  it('từ mình thêm vào chủ đề của nhóm ĐÃ RỜI (không còn thấy chủ đề): không hiện nút sửa', () => {
    expect(canManageWord({ deck_id: 'd-da-roi-nhom' }, deckById, member)).toBe(false)
  })

  it('chủ đề cộng đồng đã lưu (followed): chỉ đọc — không quản lý, không thêm từ, không sửa từ', () => {
    const followed = { id: 'd3', group_id: null, followed: true }
    const map = new Map([['d3', followed]])
    for (const ctx of [member, superAdmin]) {
      expect(canManageDeck(followed, ctx)).toBe(false)
      expect(canAddWordToDeck(followed, ctx)).toBe(false)
      expect(canManageWord({ deck_id: 'd3' }, map, ctx)).toBe(false)
    }
  })
})

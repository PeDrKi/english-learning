import { afterEach, describe, expect, it } from 'vitest'
import { NAV_PREFIX, NAV_SHORTCUTS, shouldIgnoreActivationKey, shouldIgnoreShortcut } from './shortcuts'

const keydownOn = (el) => {
  let seen
  el.addEventListener('keydown', (e) => (seen = e), { once: true })
  el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  return seen
}
const mount = (html) => {
  document.body.innerHTML = html
  return document.body.firstElementChild
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('shouldIgnoreShortcut', () => {
  it('không có hộp thoại → không bỏ qua', () => {
    mount('<button>x</button>')
    expect(shouldIgnoreShortcut()).toBe(false)
  })

  it.each(['dialog', 'alertdialog'])('đang mở hộp thoại (role="%s") → bỏ qua', (role) => {
    mount(`<div role="${role}"><button>Huỷ</button></div>`)
    expect(shouldIgnoreShortcut()).toBe(true)
  })
})

describe('shouldIgnoreActivationKey (Enter/Space)', () => {
  it('focus ở thân trang hoặc phần tử thường → phím tắt được chạy', () => {
    expect(shouldIgnoreActivationKey(keydownOn(document.body))).toBe(false)
    expect(shouldIgnoreActivationKey(keydownOn(mount('<p>chữ</p>')))).toBe(false)
  })

  it.each([
    '<button>Bộ lọc</button>',
    '<a href="#x">liên kết</a>',
    '<details><summary>mở</summary></details>',
    '<div role="tab" tabindex="0">tab</div>',
    '<button><svg><path /></svg></button>',
  ])('focus ở điều khiển %s → nhường cho hành vi gốc của trình duyệt', (html) => {
    const root = mount(html)
    const target = root.querySelector('summary, path') || root
    expect(shouldIgnoreActivationKey(keydownOn(target))).toBe(true)
  })

  it('tấm flashcard (role="button" + data-hotkey-surface) là đích của phím tắt → KHÔNG nhường', () => {
    const card = mount('<div role="button" tabindex="0" data-hotkey-surface=""><span>từ</span></div>')
    expect(shouldIgnoreActivationKey(keydownOn(card))).toBe(false)
    expect(shouldIgnoreActivationKey(keydownOn(card.querySelector('span')))).toBe(false)
  })

  it('nút nằm TRONG flashcard (loa, cờ) vẫn là nút → nhường', () => {
    const card = mount('<div role="button" data-hotkey-surface=""><button>loa</button></div>')
    expect(shouldIgnoreActivationKey(keydownOn(card.querySelector('button')))).toBe(true)
  })

  it('đang mở hộp thoại → bỏ qua', () => {
    mount('<div role="dialog"></div>')
    expect(shouldIgnoreActivationKey(keydownOn(document.body))).toBe(true)
  })
})

describe('bảng phím chuyển mục', () => {
  it('mỗi mục 1 chữ cái riêng, không trùng nhau', () => {
    const keys = NAV_SHORTCUTS.map((s) => s.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys.every((k) => /^[a-z]$/.test(k))).toBe(true)
  })

  it('không trùng phím đơn của các màn (h, r) — bấm "g rồi phím" không kích hoạt nhầm việc khác', () => {
    const keys = NAV_SHORTCUTS.map((s) => s.key)
    expect(keys).not.toContain('h')
    expect(keys).not.toContain('r')
    expect(NAV_PREFIX).toBe('g')
  })

  it('chỉ tab Quản trị giới hạn cho super admin', () => {
    expect(NAV_SHORTCUTS.filter((s) => s.superAdminOnly).map((s) => s.tab)).toEqual(['admin'])
  })
})

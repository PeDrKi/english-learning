import { describe, expect, it, beforeEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useTabRoute } from './useTabRoute'
import { NOT_FOUND, pathOfTab, resolvePath, suggestTab, tabOfPath } from '../lib/routes'

// jsdom có History API thật, nên test được đúng hành vi người dùng gặp: bấm Back sau khi chuyển
// tab phải quay lại tab trước chứ không rời app.
beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

async function waitForPath(path, timeoutMs = 1000) {
  const deadline = Date.now() + timeoutMs
  while (window.location.pathname !== path && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 10))
  }
}

describe('tabOfPath / pathOfTab', () => {
  it('khớp hai chiều cho mọi tab', () => {
    for (const tab of [
      'study',
      'quiz',
      'spelling',
      'ipa',
      'tenses',
      'stats',
      'list',
      'add',
      'phrases',
      'decks',
      'groups',
      'admin',
    ]) {
      expect(tabOfPath(pathOfTab(tab))).toBe(tab)
    }
  })

  it('bỏ qua dấu / thừa ở cuối', () => {
    expect(tabOfPath('/quiz/')).toBe('quiz')
  })

  it('đường dẫn lạ → null; không phân biệt hoa/thường', () => {
    expect(tabOfPath('/khong-co-that')).toBeNull()
    expect(tabOfPath('/Quiz')).toBe('quiz')
  })

  it('resolvePath: trang thật, bí danh (kèm đường dẫn chuẩn để đổi URL), còn lại là 404', () => {
    expect(resolvePath('/stats')).toEqual({ tab: 'stats' })
    expect(resolvePath('/home')).toEqual({ tab: 'study', redirectTo: '/' })
    expect(resolvePath('/deck/')).toEqual({ tab: 'decks', redirectTo: '/decks' })
    expect(resolvePath('/abc/def')).toEqual({ tab: NOT_FOUND })
  })

  it('suggestTab: gợi ý khi gõ nhầm 1–2 ký tự, không đoán bừa, không gợi ý Quản trị cho người thường', () => {
    expect(suggestTab('/quizz')).toBe('quiz')
    expect(suggestTab('/spleling')).toBe('spelling')
    expect(suggestTab('/phrasse/123')).toBe('phrases')
    expect(suggestTab('/banana')).toBeNull()
    expect(suggestTab('/')).toBeNull()
    expect(suggestTab('/admn')).toBeNull()
    expect(suggestTab('/admn', { includeAdmin: true })).toBe('admin')
  })
})

describe('useTabRoute', () => {
  it('mở app ở /quiz thì vào thẳng tab Quiz', () => {
    window.history.replaceState(null, '', '/quiz')
    const { result } = renderHook(() => useTabRoute())
    expect(result.current[0]).toBe('quiz')
  })

  it('đường dẫn lạ → trang "Không tìm thấy", GIỮ nguyên URL để người dùng thấy mình gõ gì', () => {
    window.history.replaceState(null, '', '/khong-co-that')
    const { result } = renderHook(() => useTabRoute())
    expect(result.current[0]).toBe(NOT_FOUND)
    expect(window.location.pathname).toBe('/khong-co-that')
  })

  it('bí danh dễ gõ (/word) → tự chuyển sang đường dẫn chuẩn, không hiện 404', () => {
    window.history.replaceState(null, '', '/word')
    const { result } = renderHook(() => useTabRoute())
    expect(result.current[0]).toBe('list')
    expect(window.location.pathname).toBe('/words')
  })

  it('chuyển tab đổi URL; bấm Back quay lại tab trước thay vì rời app', async () => {
    const { result } = renderHook(() => useTabRoute())
    act(() => result.current[1]('quiz'))
    expect(window.location.pathname).toBe('/quiz')

    act(() => result.current[1]('stats'))
    expect(window.location.pathname).toBe('/stats')

    await act(async () => {
      window.history.back()
      // jsdom xử lý điều hướng lịch sử bất đồng bộ — chờ tới khi URL thật sự đổi.
      await waitForPath('/quiz')
    })
    expect(window.location.pathname).toBe('/quiz')
    expect(result.current[0]).toBe('quiz')
  })

  it('chọn lại đúng tab đang mở không đẩy thêm mục lịch sử', async () => {
    const { result } = renderHook(() => useTabRoute())
    act(() => result.current[1]('quiz'))
    act(() => result.current[1]('quiz'))
    await act(async () => {
      window.history.back()
      await waitForPath('/')
    })
    // Chỉ cần 1 lần Back là về lại trang gốc.
    expect(window.location.pathname).toBe('/')
  })
})

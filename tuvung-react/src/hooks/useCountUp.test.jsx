import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { useCountUp } from './useCountUp'

function Counter({ value }) {
  return <output>{useCountUp(value, { duration: 400 })}</output>
}
const shown = () => Number(screen.getByRole('status').textContent)

// Điều khiển requestAnimationFrame bằng tay: mỗi lần `frame(ms)` chạy đúng 1 khung hình tại mốc `ms`.
let callbacks
const frame = (now) =>
  act(() => {
    const pending = callbacks
    callbacks = []
    pending.forEach((cb) => cb(now))
  })
const setReducedMotion = (reduce) => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: reduce })
}

beforeEach(() => {
  callbacks = []
  vi.stubGlobal('requestAnimationFrame', (cb) => callbacks.push(cb))
  vi.stubGlobal('cancelAnimationFrame', () => {
    callbacks = []
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  delete window.matchMedia
})

describe('useCountUp', () => {
  it('đếm từ 0 lên đích theo thời gian, kết thúc ĐÚNG bằng đích', () => {
    setReducedMotion(false)
    render(<Counter value={100} />)
    expect(shown()).toBe(0)
    frame(0)
    frame(200)
    expect(shown()).toBeGreaterThan(50) // ease-out: nửa thời gian đã đi quá nửa quãng
    expect(shown()).toBeLessThan(100)
    frame(400)
    expect(shown()).toBe(100)
    expect(callbacks).toHaveLength(0) // dừng xin khung hình khi đã xong
  })

  it('đích đổi giữa chừng: đếm tiếp từ số đang hiện, không quay về 0 và không lóe số đích', () => {
    setReducedMotion(false)
    const { rerender } = render(<Counter value={100} />)
    frame(0)
    frame(200)
    const mid = shown()
    rerender(<Counter value={300} />)
    expect(shown()).toBe(mid)
    frame(1000)
    frame(1400)
    expect(shown()).toBe(300)
  })

  it('bật "Giảm chuyển động" → hiện thẳng đích, không xin khung hình nào', () => {
    setReducedMotion(true)
    const { rerender } = render(<Counter value={100} />)
    expect(shown()).toBe(100)
    rerender(<Counter value={250} />)
    expect(shown()).toBe(250)
    expect(callbacks).toHaveLength(0)
  })

  it('chênh lệch nhỏ (dưới 4) đổi ngay, không đếm', () => {
    setReducedMotion(false)
    const { rerender } = render(<Counter value={3} />)
    expect(shown()).toBe(3)
    rerender(<Counter value={5} />)
    expect(shown()).toBe(5)
  })

  it('không có matchMedia (môi trường test mặc định) → không chuyển động; giá trị lạ → 0', () => {
    render(<Counter value={Number.NaN} />)
    expect(shown()).toBe(0)
  })
})

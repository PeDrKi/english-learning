import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../lib/motion'

const easeOutCubic = (t) => 1 - (1 - t) ** 3
// Số nhỏ đổi ngay: đếm 0 → 2 chỉ gây nhấp nháy chứ không giúp gì.
const MIN_DELTA = 4
const shouldAnimate = (from, to) => !prefersReducedMotion() && Math.abs(to - from) >= MIN_DELTA

/**
 * Số "đếm lên" tới `target` khi vừa xuất hiện hoặc khi `target` đổi (VD ô số liệu thống kê) — giúp
 * mắt nhận ra con số vừa cập nhật. Trả về số nguyên để hiển thị.
 *
 * Bật "Giảm chuyển động" (hoặc môi trường không có matchMedia, như lúc chạy test) → trả thẳng
 * `target`, không đếm.
 */
export function useCountUp(target, { duration = 700 } = {}) {
  // Number(): máy chủ có thể trả số dưới dạng chuỗi ("1200").
  const value = Number.isFinite(Number(target)) ? Math.round(Number(target)) : 0
  const [state, setState] = useState(() => ({ target: value, shown: shouldAnimate(0, value) ? 0 : value }))

  // `target` đổi: chốt điểm xuất phát NGAY trong lúc render (không chờ effect) để không lóe con số
  // đích trong 1 khung hình trước khi bắt đầu đếm.
  if (state.target !== value) {
    setState({ target: value, shown: shouldAnimate(state.shown, value) ? state.shown : value })
  }

  const shownRef = useRef(state.shown)
  useEffect(() => {
    shownRef.current = state.shown
  }, [state.shown])

  useEffect(() => {
    const from = shownRef.current
    if (from === value) return
    let frame
    let start
    const tick = (now) => {
      start ??= now
      const progress = Math.min(1, (now - start) / duration)
      const next = progress < 1 ? Math.round(from + (value - from) * easeOutCubic(progress)) : value
      setState((s) => (s.target === value ? { target: value, shown: next } : s))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    // Bị ngắt giữa chừng (target đổi tiếp/unmount): lần sau đếm tiếp từ số đang hiện.
    return () => cancelAnimationFrame(frame)
  }, [value, duration])

  return state.target === value ? state.shown : value
}

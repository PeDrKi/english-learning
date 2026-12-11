import { useCallback, useSyncExternalStore } from 'react'

// true khi media query khớp, tự cập nhật khi cửa sổ đổi kích thước. Môi trường không có
// matchMedia (test) → false.
export function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      if (typeof window.matchMedia !== 'function') return () => {}
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => (typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : false),
    () => false,
  )
}

// Bố cục máy tính của app bắt đầu từ 721px (dưới đó là thanh điều hướng dưới đáy của điện thoại).
export const DESKTOP_QUERY = '(min-width: 721px)'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ThemeContext } from './useTheme'

const STORAGE_KEY = 'tuvung-theme'
const MEDIA_QUERY = '(prefers-color-scheme: light)'
// Đổi theo đúng 2 giá trị --ink/--ink-panel của khối :root[data-theme="light"] trong styles/globals.css,
// để thanh trạng thái/thanh địa chỉ của trình duyệt (theme-color) đổi màu khớp với app.
const THEME_COLOR = { light: '#EDE5D0', dark: '#14213D' }

// Lưu ở localStorage (không đồng bộ qua máy chủ) — vì lựa chọn theme cần áp dụng được NGAY cả
// trước khi đăng nhập (màn AuthScreen) và cần đọc được tức thời (không có độ trễ gọi mạng) để
// tránh nhấp nháy sai màu lúc tải trang (xem đoạn script chặn render trong index.html, chạy
// TRƯỚC React và đọc đúng key này).
function readStoredMode() {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

function applyTheme(effective) {
  document.documentElement.setAttribute('data-theme', effective)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', THEME_COLOR[effective])
}

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(readStoredMode)
  // Chỉ theo dõi RIÊNG sở thích màu hiện tại của hệ điều hành (1 sự kiện bên ngoài thật sự cần
  // effect để lắng nghe) — "effectiveTheme" bên dưới được TÍNH RA từ mode + systemIsLight ngay
  // trong lúc render, không lưu thêm state riêng cho nó (tránh setState lồng trong effect chỉ để
  // suy ra 1 giá trị vốn đã suy ra được từ state khác).
  const [systemIsLight, setSystemIsLight] = useState(() => window.matchMedia(MEDIA_QUERY).matches)

  useEffect(() => {
    const mq = window.matchMedia(MEDIA_QUERY)
    function onChange(e) {
      setSystemIsLight(e.matches)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const effectiveTheme = mode === 'light' || mode === 'dark' ? mode : systemIsLight ? 'light' : 'dark'

  // Đồng bộ ra ngoài React (thuộc tính trên <html> + màu thanh trạng thái trình duyệt) mỗi khi
  // effectiveTheme đổi — đây mới là side-effect thật sự cần useEffect (tương tác hệ thống ngoài).
  useEffect(() => {
    applyTheme(effectiveTheme)
  }, [effectiveTheme])

  const setMode = useCallback((next) => {
    setModeState(next)
    try {
      if (next === 'system') localStorage.removeItem(STORAGE_KEY)
      else localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // localStorage bị chặn (VD chế độ duyệt web riêng tư nghiêm ngặt) — theme vẫn đổi được
      // trong phiên hiện tại, chỉ là không nhớ lại cho lần sau.
    }
  }, [])

  // Tránh tạo mới object value ở MỌI lần render (VD khi 1 nơi dùng useTheme() khác re-render vì
  // lý do không liên quan) — nếu không, mọi consumer của useTheme() sẽ re-render theo dù mode/
  // effectiveTheme không đổi. setMode đã ổn định (useCallback ở trên) nên useMemo chỉ thực sự
  // tính lại khi mode/effectiveTheme thật sự đổi.
  const value = useMemo(() => ({ mode, effectiveTheme, setMode }), [mode, effectiveTheme, setMode])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

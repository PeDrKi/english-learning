// Định dạng ngày/giờ/số theo ngôn ngữ giao diện đang chọn. Gọi trong lúc render (component dùng
// useTranslation() sẽ tự vẽ lại khi đổi ngôn ngữ nên kết quả luôn khớp).
import { currentLocale } from '../i18n'

const toDate = (value) => (value instanceof Date ? value : new Date(value))

// Tiếng Việt: 04/07/2026. Tiếng Anh: "4 Jul 2026" — tên tháng để không nhầm ngày/tháng.
export function formatDate(value, fallback = '—') {
  if (!value) return fallback
  const locale = currentLocale()
  const options = locale.startsWith('vi')
    ? { day: '2-digit', month: '2-digit', year: 'numeric' }
    : { day: 'numeric', month: 'short', year: 'numeric' }
  return toDate(value).toLocaleDateString(locale, options)
}

export function formatTime(value, fallback = '—') {
  if (!value) return fallback
  return toDate(value).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })
}

export function formatDateTime(value, fallback = '—') {
  if (!value) return fallback
  return `${formatTime(value)} ${formatDate(value)}`
}

export function formatNumber(value) {
  return Number(value || 0).toLocaleString(currentLocale())
}

// 12500 → "12,5 N" / "12.5K" — cho nhãn trục biểu đồ.
export function formatCompact(value) {
  return new Intl.NumberFormat(currentLocale(), { notation: 'compact' }).format(Number(value || 0))
}

// Thông báo lỗi từ backend, theo ngôn ngữ giao diện.
//
// Backend trả `message` bằng tiếng Việt kèm `code` ổn định. Ở giao diện tiếng Việt hiện thẳng
// `message` (cụ thể nhất). Ở ngôn ngữ khác dịch theo `code` (namespace `errors`); mã chưa có bản
// dịch thì dùng câu chung theo mã HTTP — không bao giờ hiện một câu tiếng Việt giữa giao diện
// tiếng Anh.
import i18n, { DEFAULT_LANGUAGE } from '../i18n'

const STATUS_KEYS = {
  400: 'badRequest',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'notFound',
  409: 'conflict',
  429: 'rate_limited',
}

export function apiErrorMessage(error) {
  if (!error) return ''
  if (typeof error === 'string') return error
  const { code, message, status } = error
  // Lỗi mạng do chính frontend tạo ra → luôn có bản dịch.
  if (code === 'network_error') return i18n.t('errors:network_error')
  if (i18n.language === DEFAULT_LANGUAGE && message) return message
  if (code && i18n.exists(`errors:${code}`)) return i18n.t(`errors:${code}`)
  if (status >= 500) return i18n.t('errors:server')
  if (STATUS_KEYS[status]) return i18n.t(`errors:${STATUS_KEYS[status]}`)
  return i18n.t('errors:unknown')
}

// Phân loại lỗi tải dữ liệu lúc mở app → nội dung trang lỗi (components/ErrorPages.jsx).
export function loadErrorKind(error) {
  if (!error) return null
  if (error.code === 'network_error' || error.status === 0) return 'offline'
  if (error.status === 429) return 'rateLimited'
  if (error.status >= 500) return 'server'
  return 'unknown'
}

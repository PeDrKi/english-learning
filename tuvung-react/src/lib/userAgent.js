// Đổi chuỗi User-Agent thô thành tên dễ đọc cho danh sách "Thiết bị đang đăng nhập", VD:
// "Chrome trên Windows". Chỉ để HIỂN THỊ — nhận diện gần đúng là đủ, không dùng cho logic nào.

import i18n from '../i18n'

// Thứ tự quan trọng: Edge/Opera/Cốc Cốc đều chứa chữ "Chrome", Chrome chứa chữ "Safari".
const BROWSERS = [
  [/coc_coc_browser/i, 'Cốc Cốc'],
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser/, 'Samsung Internet'],
  [/Firefox\/|FxiOS/, 'Firefox'],
  [/Chrome\/|CriOS/, 'Chrome'],
  [/Safari\//, 'Safari'],
]

// iPhone/iPad/Android xét trước: UA của chúng cũng chứa "Mac OS X"/"Linux".
const SYSTEMS = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/CrOS/, 'ChromeOS'],
  [/Linux/, 'Linux'],
]

const firstMatch = (table, ua) => table.find(([pattern]) => pattern.test(ua))?.[1] ?? null

export function describeUserAgent(userAgent) {
  if (!userAgent) return i18n.t('account:device.unknown')
  const browser = firstMatch(BROWSERS, userAgent)
  const system = firstMatch(SYSTEMS, userAgent)
  if (browser && system) return i18n.t('account:device.browserOnSystem', { browser, system })
  return browser || system || i18n.t('account:device.unknown')
}

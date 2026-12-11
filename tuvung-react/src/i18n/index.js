// ============================================================
// Đa ngôn ngữ (i18n) — i18next + react-i18next.
//
// • Chữ giao diện nằm trong src/locales/<mã ngôn ngữ>/<namespace>.js; mỗi namespace ứng với 1 màn
//   hoặc 1 nhóm chức năng. Thêm ngôn ngữ mới = thêm 1 thư mục cùng cấu trúc + 1 dòng ở
//   LANGUAGES bên dưới (test `locales.test.js` bắt thiếu/thừa khoá so với tiếng Việt).
// • Tiếng Việt là ngôn ngữ gốc và là fallback: khoá thiếu ở ngôn ngữ khác sẽ hiện tiếng Việt
//   thay vì hiện tên khoá.
// • Lựa chọn lưu ở localStorage (như giao diện sáng/tối) — áp dụng được ngay ở màn đăng nhập,
//   không cần gọi máy chủ.
// • Tiếng Việt nằm trong gói chính; các ngôn ngữ khác tải thành chunk riêng khi cần (xem
//   `loadLanguage` bên dưới) — phần lớn người dùng để tiếng Việt, không có lý do gì bắt họ tải
//   luôn bản tiếng Anh (13KB nén) ngay lần mở đầu. Chunk đó vẫn được Service Worker cài sẵn
//   (globPatterns `**/*.js` trong vite.config.js), nên đổi ngôn ngữ khi đang offline vẫn chạy.
// ============================================================
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import vi from '../locales/vi'

export const LANGUAGES = [
  { code: 'vi', label: 'Tiếng Việt', short: 'VI', locale: 'vi-VN' },
  { code: 'en', label: 'English', short: 'EN', locale: 'en-GB' },
]
export const DEFAULT_LANGUAGE = 'vi'
const STORAGE_KEY = 'tuvung-lang'
const isSupported = (code) => LANGUAGES.some((l) => l.code === code)

// Lần đầu (chưa chọn gì): lấy ngôn ngữ ĐƯỢC HỖ TRỢ đầu tiên trong danh sách ưu tiên của trình duyệt;
// không có cái nào (VD chỉ có tiếng Pháp) → tiếng Việt, ngôn ngữ gốc của app.
export function detectLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (isSupported(saved)) return saved
  } catch {
    // localStorage bị chặn — rơi xuống dò theo trình duyệt.
  }
  const preferred = typeof navigator === 'undefined' ? [] : navigator.languages || [navigator.language]
  for (const tag of preferred) {
    const code = String(tag || '')
      .toLowerCase()
      .split('-')[0]
    if (isSupported(code)) return code
  }
  return DEFAULT_LANGUAGE
}

// Bản dịch của từng ngôn ngữ ngoài tiếng Việt: hàm tải (dynamic import → Vite tách thành chunk
// riêng). `loaded` nhớ những ngôn ngữ đã nạp để không import lại.
const LOADERS = { en: () => import('../locales/en').then((m) => m.default) }
const loaded = new Set(['vi'])

// Nạp bản dịch của 1 ngôn ngữ vào i18next. Gọi trước khi đổi ngôn ngữ; gọi lại nhiều lần vô hại.
export async function loadLanguage(code) {
  if (loaded.has(code) || !LOADERS[code]) return
  const bundle = await LOADERS[code]()
  for (const [ns, resources] of Object.entries(bundle)) i18n.addResourceBundle(code, ns, resources, true, true)
  loaded.add(code)
  // Nếu đó đúng là ngôn ngữ đang hiển thị (VD vừa mở app với lựa chọn tiếng Anh đã lưu), phải
  // thúc i18next phát lại sự kiện để các component đang hiện chữ fallback vẽ lại bằng chữ thật.
  if (i18n.language === code) await i18n.changeLanguage(code)
}

i18n.use(initReactI18next).init({
  resources: { vi },
  lng: detectLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  defaultNS: 'common',
  initAsync: false, // tiếng Việt có sẵn trong bundle → khởi tạo đồng bộ, không chờ gì cả
  interpolation: { escapeValue: false }, // React đã tự escape khi render
  returnNull: false,
  react: { useSuspense: false },
})

const syncDocumentLanguage = (code) => {
  if (typeof document !== 'undefined') document.documentElement.setAttribute('lang', code)
}
syncDocumentLanguage(i18n.language)
i18n.on('languageChanged', syncDocumentLanguage)

export function setLanguage(code) {
  if (!isSupported(code)) return
  try {
    localStorage.setItem(STORAGE_KEY, code)
  } catch {
    // Không lưu được thì vẫn đổi cho phiên hiện tại.
  }
  // Nạp bản dịch trước rồi mới đổi — đổi trước khi có chữ sẽ nhấp nháy sang tiếng Việt (fallback)
  // rồi mới sang đúng ngôn ngữ. Tải lỗi (mạng đứt và Service Worker chưa cài chunk) thì giữ
  // nguyên ngôn ngữ đang dùng, không làm trống giao diện.
  // Trả về promise để test (và nơi gọi nào cần) chờ được lúc chữ đã đổi xong.
  return loadLanguage(code).then(
    () => i18n.changeLanguage(code),
    () => {},
  )
}

// Bản dịch cho ngôn ngữ đang chọn lúc mở app. main.jsx chờ promise này trước khi render lần đầu,
// để người để tiếng Anh không thấy giao diện tiếng Việt nhấp nháy một nhịp.
export const languageReady = loadLanguage(i18n.language)

// Locale cho Intl (định dạng ngày, số) ứng với ngôn ngữ đang dùng.
export const currentLocale = () => (LANGUAGES.find((l) => l.code === i18n.language) || LANGUAGES[0]).locale

export default i18n

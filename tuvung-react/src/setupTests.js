// File setup cho vitest — chạy trước mỗi file test. Nạp thêm các matcher tiện dụng của
// @testing-library/jest-dom (VD toBeInTheDocument(), toBeDisabled()...) cho mọi test component.
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import i18n, { loadLanguage } from './i18n'

// Bản dịch tiếng Anh là chunk tải riêng khi chạy thật (xem src/i18n/index.js). Trong test thì nạp
// sẵn ngay từ đầu, để test nào cần tiếng Anh vẫn gọi i18n.changeLanguage('en') đồng bộ như trước.
// Đường tải thật (lazy) được bộ e2e kiểm trên trình duyệt thật — xem e2e/tests/learn.spec.js.
await loadLanguage('en')

// test.globals không bật (cố ý — tránh biến describe/it/expect thành global ngầm), nên
// @testing-library/react không tự nhận ra afterEach để tự dọn DOM giữa các test — phải tự
// đăng ký ở đây, nếu không mỗi `it()` sau sẽ bị cộng dồn DOM của lần render trước.
afterEach(() => cleanup())

// jsdom chưa có ResizeObserver — recharts (ResponsiveContainer) và vài component Radix cần nó.
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

// Mỗi test bắt đầu ở tiếng Việt (ngôn ngữ gốc) bất kể ngôn ngữ của máy chạy test hay test trước
// đó đã đổi sang ngôn ngữ khác; test cần tiếng Anh tự gọi i18n.changeLanguage('en').
beforeEach(async () => {
  localStorage.removeItem('tuvung-lang')
  if (i18n.language !== 'vi') await i18n.changeLanguage('vi')
})

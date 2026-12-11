import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { AuthProvider } from './contexts/AuthContext.jsx'
import { ToastProvider } from './contexts/ToastContext.jsx'
import { ConfirmProvider } from './contexts/ConfirmContext.jsx'
import { SettingsProvider } from './contexts/SettingsContext.jsx'
import { ThemeProvider } from './contexts/ThemeContext.jsx'
// Khởi tạo i18n TRƯỚC khi render để lần vẽ đầu đã đúng ngôn ngữ (xem src/i18n/index.js).
// `languageReady`: bản dịch của ngôn ngữ đang chọn — tiếng Việt có sẵn trong gói chính nên xong
// ngay, tiếng Anh là chunk riêng nên chờ đúng 1 lần tải, thay vì vẽ tiếng Việt rồi nhấp nháy đổi.
import { languageReady } from './i18n'
// Font tự host qua @fontsource (thay cho <link> tới fonts.googleapis.com/fonts.gstatic.com ở
// index.html trước đây) — chỉ import đúng các độ đậm thực sự dùng trong CSS của app (xem
// --serif/--sans/--mono). Lý do đổi: link tới Google Fonts là tài nguyên KHÁC GỐC (cross-origin),
// nằm ngoài rule cache "same-origin" của Service Worker (xem vite.config.js) — nghĩa là font
// không được cache khi offline, và mỗi lần cache trình duyệt hết hạn phải tốn thêm 1-2 vòng
// round-trip mạng (CSS → rồi mới tới file font) trước khi hiện đúng font. Tự host qua npm khiến
// các file font này trở thành tài nguyên CÙNG GỐC do chính Vite build ra, nên tự động được
// precache bởi Service Worker (generateSW quét toàn bộ thư mục build) và dùng được cả khi offline
// — không cần thêm cấu hình runtimeCaching riêng cho domain ngoài.
// Chỉ import 2 bộ ký tự (subset) thực sự cần — "latin" (chữ tiếng Anh trong từ vựng) và
// "vietnamese" (giao diện tiếng Việt, gồm cả dấu thanh/dấu phụ) — thay vì file gộp "400.css"
// (gộp TẤT CẢ ngôn ngữ Google hỗ trợ: cyrillic, greek, latin-ext...). File gộp sẽ bị Service
// Worker precache toàn bộ (~730KB cho các độ đậm đang dùng) dù 90% không bao giờ dùng tới —
// chỉ lấy đúng 2 subset cần thiết giảm còn khoảng 1/4 dung lượng đó.
// Fraunces: chỉ 400 (chữ nhãn ở màn đăng nhập), 600 (tiêu đề, mặt thẻ) và 700 (logo) — độ đậm
// 500 không có chỗ nào dùng, bỏ đi tiết kiệm ~24KB woff2 trong danh sách cài sẵn.
import '@fontsource/fraunces/latin-400.css'
import '@fontsource/fraunces/latin-600.css'
import '@fontsource/fraunces/latin-700.css'
import '@fontsource/fraunces/vietnamese-400.css'
import '@fontsource/fraunces/vietnamese-600.css'
import '@fontsource/fraunces/vietnamese-700.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/inter/vietnamese-400.css'
import '@fontsource/inter/vietnamese-500.css'
import '@fontsource/inter/vietnamese-600.css'
import '@fontsource/inter/vietnamese-700.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/vietnamese-400.css'
import '@fontsource/ibm-plex-mono/vietnamese-500.css'
import './styles/globals.css'

// .finally: tải bản dịch lỗi (mất mạng ngay lần đầu) thì vẫn render — giao diện sẽ hiện tiếng
// Việt (fallback) chứ không trắng trang.
languageReady.finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      {/* Lớp ngoài cùng: nếu ngay cả các Provider cũng lỗi thì chỉ còn cách tải lại trang. */}
      <ErrorBoundary variant="fullscreen">
        {/* ThemeProvider đặt ngoài cùng (không phụ thuộc AuthProvider) vì cần áp dụng được ngay
            cả ở màn đăng nhập, trước khi có user — xem index.html cho đoạn script chặn render
            tránh nhấp nháy sai màu lúc tải trang. */}
        <ThemeProvider>
          <ToastProvider>
            <ConfirmProvider>
              <AuthProvider>
                <SettingsProvider>
                  <App />
                </SettingsProvider>
              </AuthProvider>
            </ConfirmProvider>
          </ToastProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </StrictMode>,
  )
})

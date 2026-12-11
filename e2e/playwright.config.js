import { defineConfig, devices } from '@playwright/test'
import { API_URL, WEB_DIR, WEB_PORT, WEB_URL } from './support/env.js'

// Test đầu-cuối: Chromium thật ↔ frontend (bản build) ↔ backend ↔ PostgreSQL thật.
// Cách chạy và yêu cầu: xem README.md cạnh file này.
export default defineConfig({
  testDir: './tests',
  // Các file test dùng chung 1 database và 1 backend → chạy lần lượt, mỗi test tự tạo tài khoản
  // riêng (email ngẫu nhiên) nên không giẫm dữ liệu của nhau.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  globalSetup: './support/global-setup.js',
  globalTeardown: './support/global-teardown.js',
  use: {
    baseURL: WEB_URL,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Service Worker (PWA) giữ bản cũ của app giữa các lần chạy → tắt để luôn test bản vừa build.
    serviceWorkers: 'block',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
      testIgnore: /mobile/,
    },
    // Giả lập điện thoại bằng Chromium (kích thước, cảm ứng, user agent). KHÔNG thay được việc thử
    // trên Safari iOS thật — engine khác — nhưng bắt được lỗi bố cục và thao tác chạm.
    { name: 'iphone', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' }, testMatch: /mobile|learn|offline/ },
    { name: 'android', use: { ...devices['Pixel 7'] }, testMatch: /mobile|learn/ },
  ],
  webServer: {
    // Build với địa chỉ backend của test rồi phục vụ bản build (giống bản production).
    command: `npm run build && npx vite preview --port ${WEB_PORT} --strictPort`,
    cwd: WEB_DIR,
    env: { VITE_API_URL: API_URL },
    url: WEB_URL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})

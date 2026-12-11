// Cấu hình chung của bộ test đầu-cuối. Mọi giá trị đổi được bằng biến môi trường.
//
// Bộ test tự XOÁ SẠCH database nó trỏ tới trước mỗi lần chạy → chỉ dùng một database riêng cho
// test. Để tránh xoá nhầm, tên database bắt buộc phải chứa "e2e" hoặc "test" (kiểm ở global-setup).
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(here, '..', '..')
export const API_DIR = path.join(ROOT, 'tuvung-api')
export const WEB_DIR = path.join(ROOT, 'tuvung-react')
export const RUNTIME_DIR = path.join(here, '..', '.runtime')
export const API_LOG = path.join(RUNTIME_DIR, 'api.log')
export const API_PID = path.join(RUNTIME_DIR, 'api.pid')

export const DATABASE_URL = process.env.E2E_DATABASE_URL || 'postgres://tuvung:tuvung@localhost:5432/tuvung_e2e'
export const API_PORT = Number(process.env.E2E_API_PORT || 3100)
export const WEB_PORT = Number(process.env.E2E_WEB_PORT || 4273)
export const API_URL = `http://localhost:${API_PORT}`
export const WEB_URL = `http://localhost:${WEB_PORT}`

export const PASSWORD = 'matkhau-e2e-123'

// Biến môi trường cho tiến trình backend khi chạy test.
export const apiEnv = () => ({
  ...process.env,
  NODE_ENV: 'development',
  PORT: String(API_PORT),
  DATABASE_URL,
  JWT_ACCESS_SECRET: 'e2e-secret-e2e-secret-e2e-secret-0123456789',
  CORS_ORIGINS: WEB_URL,
  APP_URL: WEB_URL,
  MAIL_DRIVER: 'console', // email đặt lại mật khẩu được in ra log — test đọc liên kết từ đó
  RATE_LIMIT_ENABLED: 'false', // cả bộ test đi từ 1 địa chỉ, sẽ chạm giới hạn đăng nhập
  PASSWORD_RESET_MIN_RESPONSE_MS: '0',
  REQUEST_LOG: 'false',
})

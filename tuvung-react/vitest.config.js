import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    // jsdom mô phỏng DOM trong Node — cần cho test component (render, click, ...) bằng
    // @testing-library/react. Các test hàm thuần cũ (srs.test.js, stats.test.js...) chạy dưới
    // jsdom vẫn bình thường vì chúng không phụ thuộc gì đặc thù của môi trường 'node'.
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.js'],
    include: ['src/**/*.test.{js,jsx}'],
  },
})

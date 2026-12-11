import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Bỏ các file .woff "cũ" mà @fontsource kèm theo bên cạnh .woff2.
//
// Mọi trình duyệt chạy được app này (ES modules, Service Worker) đều đọc được woff2 — woff2 phổ
// cập từ 2017. Giữ lại .woff chỉ làm gói build nặng thêm ~316KB mà không ai tải. Plugin xoá file
// .woff khỏi bundle VÀ xoá luôn phần `url(....woff) format("woff")` trong @font-face, để CSS
// không trỏ tới file không còn tồn tại.
function woff2Only() {
  return {
    name: 'tuvung-woff2-only',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const [name, asset] of Object.entries(bundle)) {
        if (asset.type !== 'asset') continue
        if (name.endsWith('.woff')) delete bundle[name]
        else if (name.endsWith('.css') && typeof asset.source === 'string') {
          asset.source = asset.source.replace(/,\s*url\([^)]*\.woff\)\s*format\(["']woff["']\)/g, '')
        }
      }
    },
  }
}

// Siết CSP `connect-src` trong dist/_headers (Cloudflare Pages) về đúng các nơi trang được gọi tới:
// chính nó, API (VITE_API_URL), từ điển dictionaryapi.dev. public/_headers để `https:` cho chạy
// được khi chưa biết địa chỉ API; lúc build có VITE_API_URL thì thay bằng danh sách cụ thể — mã độc
// lỡ chèn được vào trang cũng không gửi dữ liệu ra máy chủ lạ.
const DICTIONARY_ORIGIN = 'https://api.dictionaryapi.dev'
export function tightenConnectSrc(headers, apiUrl) {
  if (!apiUrl) return headers
  const apiOrigin = new URL(apiUrl).origin
  return headers.replace("connect-src 'self' https:", `connect-src 'self' ${apiOrigin} ${DICTIONARY_ORIGIN}`)
}
function cspConnectSrc(apiUrl) {
  return {
    name: 'tuvung-csp-connect-src',
    apply: 'build',
    writeBundle({ dir }) {
      const file = `${dir}/_headers`
      if (existsSync(file)) writeFileSync(file, tightenConnectSrc(readFileSync(file, 'utf8'), apiUrl))
    },
  }
}

export default defineConfig(({ mode }) => ({
  // `@/…` = thư mục src — quy ước import của shadcn/ui (xem components.json).
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    react(),
    tailwindcss(),
    woff2Only(),
    cspConnectSrc(loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL || process.env.VITE_API_URL),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icon.svg',
        'icon-maskable.svg',
        'pwa-192.png',
        'pwa-512.png',
        'pwa-maskable-512.png',
        'apple-touch-icon.png',
      ],
      manifest: false, // we ship our own /public/manifest.json
      workbox: {
        // Mặc định workbox chỉ precache {js,wasm,css,html} — thêm woff2 để font tự host qua
        // @fontsource (xem main.jsx) cũng được cài sẵn (precache) ngay từ lần cài PWA đầu tiên,
        // dùng được offline ngay cả TRƯỚC khi trình duyệt từng tải font đó qua mạng — không chỉ
        // dựa vào cache "khi đã từng fetch" của rule StaleWhileRevalidate bên dưới.
        globPatterns: ['**/*.{js,wasm,css,html,woff2}'],
        // Nhập thêm phần xử lý thông báo đẩy (nhắc học) vào service worker do workbox sinh ra —
        // xem public/push-sw.js. Làm cách này để giữ nguyên toàn bộ phần precache/offline sẵn có,
        // thay vì chuyển sang tự viết cả service worker (injectManifest).
        importScripts: ['/push-sw.js'],
        // KHÔNG cài sẵn chunk dashboard quản trị: đó là recharts (~375KB) mà chỉ super admin mở.
        // Người học bình thường không bao giờ dùng tới, nhưng trước đây máy nào cài PWA cũng phải
        // tải — chiếm 27% dung lượng cài. Bỏ khỏi precache thôi, KHÔNG mất tính năng: rule
        // StaleWhileRevalidate bên dưới vẫn cache chunk này sau lần mở đầu tiên, nên super admin
        // mở lại khi offline vẫn được.
        globIgnores: ['**/AdminOverview-*.js', '**/AdminOverview-*.js.map'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === self.location.origin,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'tuvung-static' },
          },
        ],
      },
    }),
  ],
}))

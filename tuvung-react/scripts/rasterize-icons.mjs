// Xuất các icon PNG dùng cho PWA (pwa-192.png, pwa-512.png, pwa-maskable-512.png,
// apple-touch-icon.png) từ 2 file nguồn public/icon.svg và public/icon-maskable.svg.
//
// Vì sao cần script riêng thay vì chỉ dùng icon.svg (mượt ở mọi kích thước): iOS Safari không
// hiển thị icon SVG khi "Thêm vào Màn hình chính" (cần PNG cho apple-touch-icon), và icon dùng
// cho purpose "maskable" trong manifest.json cần là ảnh raster đúng kích thước theo khuyến nghị
// của Android/Chrome (không phải mọi launcher đọc được maskable dạng SVG). Không dùng ImageMagick
// (`convert`) trực tiếp vì môi trường build không có sẵn delegate rsvg-convert để rasterize SVG —
// dùng Chromium (Playwright) chụp ảnh màn hình trang HTML nhúng SVG thay thế, cho kết quả chính
// xác 1:1 với cách trình duyệt tự vẽ SVG.
//
// Chạy lại khi nào: chỉ cần chạy lại nếu sửa nội dung public/icon.svg hoặc
// public/icon-maskable.svg — không phải bước bắt buộc của `npm run build` bình thường (PNG đầu
// ra đã có sẵn trong public/, được commit cùng repo).
//
// Cách chạy: cần gói `playwright` (đã cài global trong môi trường dev lúc tạo icon này) và trình
// duyệt Chromium đã tải sẵn.
//   node scripts/rasterize-icons.mjs
import { chromium } from 'playwright'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const PUB = path.join(ROOT, '..', 'public')

const jobs = [
  { svg: 'icon.svg', out: 'pwa-192.png', size: 192 },
  { svg: 'icon.svg', out: 'pwa-512.png', size: 512 },
  { svg: 'icon.svg', out: 'apple-touch-icon.png', size: 180 },
  { svg: 'icon-maskable.svg', out: 'pwa-maskable-512.png', size: 512 },
]

const browser = await chromium.launch()
const page = await browser.newPage()

for (const job of jobs) {
  const svgContent = fs.readFileSync(path.join(PUB, job.svg), 'utf8')
  const html = `<!doctype html><html><head><style>html,body{margin:0;padding:0;}</style></head><body>${svgContent.replace('<svg ', `<svg width="${job.size}" height="${job.size}" `)}</body></html>`
  await page.setViewportSize({ width: job.size, height: job.size })
  await page.setContent(html)
  await page.screenshot({ path: path.join(PUB, job.out) })
  console.log('wrote', job.out)
}

await browser.close()

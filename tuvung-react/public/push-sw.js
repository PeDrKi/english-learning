/* global self, clients */
// Phần Service Worker xử lý THÔNG BÁO ĐẨY (nhắc học).
//
// File này được nhập vào service worker do vite-plugin-pwa sinh ra (`workbox.importScripts` trong
// vite.config.js) thay vì tự viết cả service worker: giữ nguyên toàn bộ phần precache/offline đã
// chạy tốt, chỉ thêm 2 trình xử lý sự kiện.
//
// Phần quyết định nhắc AI, LÚC NÀO nằm ở backend (tuvung-api/src/jobs/sendReminders.js) — ở đây chỉ
// hiện thông báo và mở app khi người dùng bấm vào.

// Hai nút trên thông báo. Trên máy tính (Chrome/Edge/Firefox) chúng hiện thành nút bấm được ngay
// trong thông báo: bấm "Học ngay" là vào thẳng màn Học, khỏi phải tìm lại tab. Trình duyệt nào
// không hỗ trợ `actions` thì lặng lẽ bỏ qua — thông báo vẫn hiện bình thường.
const ACTIONS = [
  { action: 'study', title: 'Học ngay' },
  { action: 'later', title: 'Để sau' },
]

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    // Nội dung lạ (không phải JSON) — vẫn hiện thông báo mặc định còn hơn im lặng.
  }
  const title = data.title || 'Tới giờ ôn từ rồi'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || 'Mở Từ Vựng để ôn vài thẻ nhé.',
      icon: '/pwa-192.png',
      badge: '/pwa-192.png',
      lang: 'vi',
      // Cùng tag → lời nhắc mới THAY THẾ lời nhắc cũ chưa đọc, không chất đống thông báo.
      tag: 'tuvung-reminder',
      renotify: true,
      // Trên máy tính thông báo thường tự biến mất sau ~20 giây. Một lời nhắc học mà người dùng
      // đang gõ dở việc khác thì coi như mất luôn — giữ lại tới khi họ bấm (hoặc tự tắt). Đã có
      // nút "Để sau" nên giữ lại không thành bẫy. Vài hệ điều hành bỏ qua cờ này.
      requireInteraction: true,
      actions: ACTIONS,
      data: { url: data.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  // "Để sau" = chỉ tắt thông báo, không mở app. Lời nhắc hôm sau vẫn tới bình thường.
  if (event.action === 'later') return
  const url = (event.notification.data && event.notification.data.url) || '/'
  // Đang mở sẵn app ở tab nào đó → đưa tab đó lên, không mở thêm tab mới.
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
          client.navigate(url)
          return client.focus()
        }
      }
      return clients.openWindow(url)
    }),
  )
})

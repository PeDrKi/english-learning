// Bật/tắt thông báo đẩy ở phía trình duyệt.
//
// Phần quyết định nhắc ai, lúc nào nằm ở backend (`tuvung-api/src/jobs/sendReminders.js`); ở đây
// chỉ lo xin quyền, đăng ký với dịch vụ push của trình duyệt, và trả về thông tin đăng ký để gửi
// lên máy chủ.
//
// Lưu ý thực tế:
//   • Chỉ xin quyền NGAY LÚC người dùng chủ động bật — xin lúc vừa mở app là cách chắc chắn nhất
//     để bị từ chối vĩnh viễn (và Chrome còn phạt những site làm vậy).
//   • iOS/Safari chỉ cho nhận thông báo khi app ĐÃ ĐƯỢC CÀI vào màn hình chính (iOS 16.4+).

export function pushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    typeof Notification !== 'undefined'
  )
}

// Trạng thái quyền thông báo của trang này: 'granted' | 'denied' | 'default' | 'unsupported'.
//
// Phân biệt 'denied' là quan trọng: khi người dùng (hoặc chính sách của trình duyệt) đã chặn thông
// báo, `Notification.requestPermission()` trả 'denied' NGAY, không hiện hộp xin quyền nào cả. Nếu
// giao diện không biết điều đó thì nút "Bật" trông như hỏng: bấm vào, không có gì xảy ra. Biết
// trước thì chỉ cho người dùng đường mở lại.
export function notificationPermission() {
  if (!pushSupported()) return 'unsupported'
  return Notification.permission
}

// Khoá VAPID được truyền dạng base64url; PushManager cần Uint8Array.
export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i)
  return out
}

async function registration() {
  return navigator.serviceWorker.ready
}

// Đăng ký hiện có của THIẾT BỊ NÀY (nếu có), để giao diện biết đang bật hay tắt.
export async function currentPushSubscription() {
  if (!pushSupported()) return null
  try {
    const reg = await registration()
    return await reg.pushManager.getSubscription()
  } catch {
    return null
  }
}

/**
 * Xin quyền rồi đăng ký. Trả về object đăng ký (dạng JSON gửi thẳng lên API được), hoặc:
 *   - 'denied'       người dùng từ chối (hoặc đã từ chối trước đó)
 *   - 'unsupported'  trình duyệt không hỗ trợ
 */
export async function enablePush(publicKey) {
  if (!pushSupported()) return 'unsupported'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return 'denied'
  const reg = await registration()
  const existing = await reg.pushManager.getSubscription()
  // Đăng ký cũ có thể gắn với khoá VAPID CŨ (máy chủ vừa đổi khoá) → bỏ rồi đăng ký lại cho chắc.
  if (existing) await existing.unsubscribe()
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true, // bắt buộc trên Chrome: mỗi lần đẩy phải hiện thông báo cho người dùng thấy
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  })
  return sub.toJSON()
}

// Huỷ đăng ký ở phía trình duyệt. Trả về endpoint vừa huỷ để nơi gọi báo lên máy chủ xoá nốt.
export async function disablePush() {
  const sub = await currentPushSubscription()
  if (!sub) return null
  const { endpoint } = sub
  await sub.unsubscribe()
  return endpoint
}

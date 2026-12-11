import { api } from './apiClient'

// Đăng ký nhận nhắc học qua thông báo đẩy. Mỗi thiết bị/trình duyệt một đăng ký.
//
// Khoá công khai (VAPID) lấy từ máy chủ chứ không nhúng lúc build: đổi khoá chỉ cần đổi biến môi
// trường ở backend, không phải build lại frontend. `enabled = false` nghĩa là máy chủ chưa cấu
// hình khoá → giao diện ẩn hẳn phần nhắc học thay vì để người dùng bật rồi mới báo lỗi.
export function getPushPublicKey() {
  return api.get('/push/public-key')
}

export function subscribePush(subscription) {
  return api.post('/push/subscribe', subscription)
}

export function unsubscribePush(endpoint) {
  return api.post('/push/unsubscribe', { endpoint })
}

// Gửi ngay một thông báo thử tới mọi thiết bị đã bật nhắc của người này. Đi qua đúng đường mà lời
// nhắc thật đi, nên thấy được thông báo là bằng chứng cả chuỗi đang hoạt động.
export function sendTestPush() {
  return api.post('/push/test', {})
}

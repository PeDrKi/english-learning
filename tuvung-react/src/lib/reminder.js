import * as pushApi from '../api/pushApi'
import { enablePush } from './push'

// Bật nhắc học trên thiết bị này: xin quyền + đăng ký với trình duyệt + báo máy chủ. Dùng chung
// cho hộp Cài đặt và lời mời sau phiên học, để hai chỗ không lệch nhau.
// Trả về 'ok' | 'denied' | 'unsupported' | 'save_failed'. Việc bật cờ `reminderEnabled` của tài
// khoản là của nơi gọi (cần updateSettings từ context).
export async function turnOnReminder(publicKey) {
  const sub = await enablePush(publicKey)
  if (sub === 'denied' || sub === 'unsupported') return sub
  const { error } = await pushApi.subscribePush(sub)
  return error ? 'save_failed' : 'ok'
}

// Lời mời bật nhắc (ngoài hộp Cài đặt) chỉ hỏi tới khi người dùng trả lời "Không" một lần. Nhớ
// theo trình duyệt — nhắc học vốn bật riêng từng thiết bị. localStorage bị chặn thì coi như chưa
// từ chối: tệ nhất là hỏi lại, không làm hỏng gì.
const DISMISS_KEY = 'tuvung-reminder-prompt-dismissed'

export function reminderPromptDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

export function dismissReminderPrompt() {
  try {
    localStorage.setItem(DISMISS_KEY, '1')
  } catch {
    // bỏ qua — xem ghi chú ở trên
  }
}

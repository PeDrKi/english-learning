import { useEffect, useSyncExternalStore } from 'react'
import * as communityApi from '../api/communityApi'

// Số thông báo cộng đồng CHƯA ĐỌC, dùng chung giữa nhãn ở thanh điều hướng (mục Khám phá) và danh
// sách thông báo trong trang Khám phá — đọc xong ở đó thì nhãn tắt ngay. Tự hỏi lại máy chủ mỗi
// POLL_MS và khi người dùng quay lại tab; không dùng WebSocket cho một con số nhỏ như vậy.
const POLL_MS = 5 * 60_000

let unread = 0
const listeners = new Set()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function setUnread(n) {
  if (n === unread) return
  unread = n
  emit()
}

export async function refreshUnread() {
  const { data, error } = await communityApi.listNotifications()
  if (!error) setUnread(data.unread)
  return error ? null : data
}

// `poll`: chỉ 1 nơi (thanh điều hướng) bật hỏi định kỳ; nơi khác chỉ đọc con số.
export function useCommunityUnread({ poll = false } = {}) {
  useEffect(() => {
    if (!poll) return
    refreshUnread()
    const timer = setInterval(refreshUnread, POLL_MS)
    const onFocus = () => document.visibilityState === 'visible' && refreshUnread()
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [poll])
  return useSyncExternalStore(subscribe, () => unread)
}

import { pathOfTab } from './routes'

// Chuyển tab từ chỗ không có `onSelectTab` (hộp thoại Cài đặt…): đổi URL rồi phát `popstate` — đúng
// tín hiệu useTabRoute đang nghe, nên app đổi tab như khi bấm Back/Forward.
export function goToTab(tab) {
  const path = pathOfTab(tab)
  if (window.location.pathname !== path) window.history.pushState({ tab }, '', path)
  window.dispatchEvent(new PopStateEvent('popstate', { state: { tab } }))
}

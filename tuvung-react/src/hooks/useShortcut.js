import { useHotkeys } from 'react-hotkeys-hook'
import { shouldIgnoreActivationKey, shouldIgnoreShortcut } from '../lib/shortcuts'

/**
 * Đăng ký phím tắt toàn trang — lớp mỏng quanh `useHotkeys` (react-hotkeys-hook) để mọi phím tắt
 * của app có CÙNG luật:
 *   • không chạy khi đang gõ trong ô nhập / ô chọn (mặc định của thư viện);
 *   • không chạy khi đang mở hộp thoại;
 *   • tự chặn hành vi mặc định của trình duyệt (VD Space cuộn trang) khi phím tắt thật sự chạy;
 *   • `activation: true` cho Enter/Space: nhường khi focus đang ở một nút/đường dẫn (xem lib/shortcuts).
 *
 * `keys`: cú pháp của thư viện — 'h', ['space', 'enter'], tổ hợp 'shift+slash'. (Chuỗi phím kiểu
 * 'g>s' KHÔNG đi qua luật `ignoreEventWhen` của thư viện — xem components/GlobalShortcuts.jsx tự kiểm.)
 * `handler` luôn là bản mới nhất của lần render gần nhất (không cần mảng deps).
 * Phím so theo VỊ TRÍ phím (event.code), nên không phụ thuộc bộ gõ tiếng Việt đang bật.
 */
export function useShortcut(keys, handler, { enabled = true, activation = false, ...options } = {}) {
  useHotkeys(keys, handler, {
    enabled,
    preventDefault: true,
    enableOnFormTags: false,
    enableOnContentEditable: false,
    ignoreEventWhen: activation ? shouldIgnoreActivationKey : shouldIgnoreShortcut,
    ...options,
  })
}

// Phím số 1–4 (chọn đáp án / mức chấm). Thư viện coi hàng số và bàn phím số (numpad) là một.
export const ANSWER_KEYS = ['1', '2', '3', '4']
// Số vừa bấm (1–9) lấy từ sự kiện, null nếu không phải phím số.
export function digitOf(event) {
  const match = /^(?:Digit|Numpad)([1-9])$/.exec(event.code || '')
  return match ? Number(match[1]) : null
}

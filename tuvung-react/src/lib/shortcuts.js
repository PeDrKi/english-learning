// Phím tắt bàn phím (bản máy tính) — bảng phím dùng chung và các luật "nhường".
//
// Phím tắt toàn trang phải NHƯỜNG khi người dùng đang làm việc khác: gõ trong ô nhập (thư viện
// react-hotkeys-hook tự lo, xem hooks/useShortcut.js), hoặc đang mở hộp thoại (Tài khoản, Cài đặt,
// xác nhận…) — không nhường thì bấm số "2" khi hộp thoại đang mở sẽ chọn luôn đáp án quiz phía sau.

// "g rồi <phím>" chuyển tab (kiểu Gmail/GitHub). Chữ cái lấy theo tên tiếng Anh của mục để dùng
// chung cho mọi ngôn ngữ giao diện; không trùng với phím đơn nào ở các màn (1–4, h, r, mũi tên…).
export const NAV_SHORTCUTS = [
  { tab: 'study', key: 's' },
  { tab: 'quiz', key: 'q' },
  { tab: 'spelling', key: 'e' },
  { tab: 'match', key: 'k' },
  { tab: 'ipa', key: 'i' },
  { tab: 'tenses', key: 't' },
  { tab: 'stats', key: 'a' },
  { tab: 'list', key: 'w' },
  { tab: 'add', key: 'n' },
  { tab: 'phrases', key: 'p' },
  { tab: 'collocations', key: 'c' },
  { tab: 'reading', key: 'o' },
  { tab: 'decks', key: 'd' },
  { tab: 'groups', key: 'g' },
  { tab: 'explore', key: 'x' },
  { tab: 'admin', key: 'm', superAdminOnly: true },
]
export const NAV_PREFIX = 'g'

export const isDialogOpen = () => document.querySelector('[role="dialog"], [role="alertdialog"]') !== null

// Bỏ qua phím tắt khi đang mở hộp thoại.
export function shouldIgnoreShortcut() {
  return isDialogOpen()
}

const CONTROL_SELECTOR = 'button, a[href], summary, [role="button"], [role="tab"], [role="link"]'

// Dùng cho phím Enter/Space: nếu focus đang ở một nút/đường dẫn/tab thì hai phím này là để KÍCH HOẠT
// chính điều khiển đó (hành vi gốc của trình duyệt) — phím tắt toàn trang không được giành lấy.
// Ngoại lệ: phần tử đánh dấu `data-hotkey-surface` (tấm flashcard) — chính nó là đích của phím tắt.
export function shouldIgnoreActivationKey(event) {
  if (isDialogOpen()) return true
  const target = event.target
  if (!(target instanceof Element)) return false
  const control = target.closest(CONTROL_SELECTOR)
  return control !== null && !control.hasAttribute('data-hotkey-surface')
}

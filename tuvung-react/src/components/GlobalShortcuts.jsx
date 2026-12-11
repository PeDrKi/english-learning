import { useHotkeys } from 'react-hotkeys-hook'
import { isDialogOpen, NAV_PREFIX, NAV_SHORTCUTS } from '../lib/shortcuts'
import { useShortcut } from '../hooks/useShortcut'

const SEQUENCE_OPTIONS = { enableOnFormTags: false, enableOnContentEditable: false }

// 1 chuỗi phím "g rồi <phím>" → chuyển sang 1 tab. Component rỗng (không vẽ gì) để mỗi phím là 1
// lần gọi hook độc lập — số tab đổi theo vai trò (tab Quản trị) mà không vi phạm luật của hook.
function NavShortcut({ shortcutKey, onTrigger }) {
  useHotkeys(
    `${NAV_PREFIX}>${shortcutKey}`,
    () => {
      // Thư viện không áp `ignoreEventWhen` cho chuỗi phím → tự nhường khi đang mở hộp thoại.
      if (!isDialogOpen()) onTrigger()
    },
    SEQUENCE_OPTIONS,
  )
  return null
}

/**
 * Phím tắt dùng ở MỌI màn (bản máy tính):
 *   • g rồi <chữ cái>  → chuyển tab (bảng NAV_SHORTCUTS)
 *   • ?                → mở bảng phím tắt
 *   • /                → nhảy vào ô tìm kiếm của màn đang mở (nếu có)
 */
export default function GlobalShortcuts({ onSelectTab, onOpenHelp, isSuperAdmin }) {
  useShortcut('shift+slash', onOpenHelp)
  useShortcut('slash', () => {
    const search = document.querySelector('main input[type="search"]')
    if (search) {
      search.focus()
      search.select()
    }
  })
  return NAV_SHORTCUTS.filter((s) => !s.superAdminOnly || isSuperAdmin).map((s) => (
    <NavShortcut key={s.tab} shortcutKey={s.key} onTrigger={() => onSelectTab(s.tab)} />
  ))
}

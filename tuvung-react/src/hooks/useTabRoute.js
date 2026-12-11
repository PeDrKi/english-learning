import { useCallback, useEffect, useState } from 'react'
import { pathOfTab, resolvePath } from '../lib/routes'

/**
 * Tab đang mở, gắn với đường dẫn trên thanh địa chỉ.
 *
 * - Mở app ở `/quiz` (bookmark, link ai gửi, tải lại trang) → vào thẳng tab Quiz.
 * - Chuyển tab bằng giao diện → thêm một mục vào lịch sử trình duyệt, nên Back quay lại tab trước
 *   thay vì thoát app.
 * - Bấm Back/Forward → `popstate`, chỉ đổi state, KHÔNG đẩy thêm mục lịch sử (nếu không sẽ kẹt
 *   vòng: Back lại đẩy một mục mới và người dùng không bao giờ ra được).
 */
export function useTabRoute() {
  const [tab, setTabState] = useState(() => resolvePath(window.location.pathname).tab)

  useEffect(() => {
    // Bí danh (/word, /home…) → đổi URL sang đường dẫn chuẩn. Đường dẫn lạ thì GIỮ NGUYÊN để trang
    // "Không tìm thấy" cho người dùng thấy họ đã gõ gì.
    const { redirectTo } = resolvePath(window.location.pathname)
    if (redirectTo) window.history.replaceState(null, '', redirectTo)
    const onPop = () => setTabState(resolvePath(window.location.pathname).tab)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const setTab = useCallback((next) => {
    setTabState(next)
    const path = pathOfTab(next)
    if (window.location.pathname !== path) window.history.pushState({ tab: next }, '', path)
  }, [])

  return [tab, setTab]
}

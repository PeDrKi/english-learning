import { Loader2 } from 'lucide-react'

// Fallback nhẹ cho <Suspense> khi 1 tab được tải theo kiểu lazy (React.lazy — xem App.jsx) còn
// đang tải mã JS của nó về. Khác với LoadingScreen (dùng lúc khởi động app, chiếm trọn màn hình)
// — component này chỉ chiếm đúng vùng nội dung của 1 tab, tránh giật layout khi tab đó tải xong.
export default function PanelLoading() {
  return (
    <div className="flex min-h-60 items-center justify-center" role="status" aria-live="polite">
      <Loader2 className="size-9 animate-spin text-primary motion-reduce:animate-pulse" aria-hidden="true" />
    </div>
  )
}

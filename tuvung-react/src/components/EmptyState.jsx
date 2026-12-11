import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'

// actionLabel + onAction: tuỳ chọn — khi có, hiện thêm 1 nút bấm ngay dưới dòng mô tả, để màn
// hình trống không chỉ NÓI người dùng phải làm gì ("Sang tab Thêm từ...") mà còn cho bấm THẲNG
// tới đó luôn (đổi tab, hoặc 1 hành động cục bộ như xoá bộ lọc) — không phải lúc nào cũng có
// (VD DecksPanel/GroupsPanel đã có sẵn form tạo mới ngay phía trên, không cần thêm nút ở đây).
export default function EmptyState({ icon, title, sub, actionLabel, onAction }) {
  return (
    <Empty className="border-0">
      <EmptyHeader>
        {icon && <EmptyMedia aria-hidden="true">{icon}</EmptyMedia>}
        <EmptyTitle as="p">{title}</EmptyTitle>
        {sub && <EmptyDescription>{sub}</EmptyDescription>}
      </EmptyHeader>
      {actionLabel && onAction && (
        <EmptyContent>
          <Button onClick={onAction}>{actionLabel}</Button>
        </EmptyContent>
      )}
    </Empty>
  )
}

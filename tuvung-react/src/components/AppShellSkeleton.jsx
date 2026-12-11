import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

// Khung xương (skeleton) mô phỏng đúng bố cục app thật (rail bên trái + các thẻ nội dung bên
// phải) — hiện trong lúc chờ tải dữ liệu (decks/words/...) sau khi đã đăng nhập xong. So với
// chỉ hiện spinner giữa màn hình trống, cách này giúp người dùng thấy ngay "hình dạng" trang sắp
// hiện ra, giảm cảm giác giật/khựng khi nội dung thật thay thế đột ngột.
const RAIL_TAB_COUNT = 8 // khớp số tab thật trong Rail.jsx
const MOBILE_TAB_COUNT = 5 // thanh dưới đáy trên điện thoại: 4 tab chính + nút "Khác"

// Người dùng bật "giảm chuyển động" thì khối xương đứng yên.
const BLOCK = 'motion-reduce:animate-none'

export default function AppShellSkeleton() {
  const { t } = useTranslation()
  return (
    <>
      {/* Chữ ẩn cho trình đọc màn hình — đặt NGOÀI khối aria-hidden bên dưới, vì aria-hidden ở
          tổ tiên sẽ ẩn luôn mọi phần tử con kể cả khi con không tự khai báo aria-hidden. */}
      <div className="sr-only" role="status" aria-live="polite">
        {t('common:status.loading')}
      </div>
      {/* shell/railwrap/rail/rail-logo/main: dùng chung khung bố cục với App + Rail thật để khung
          xương luôn trùng khít (kể cả thanh dưới đáy trên điện thoại). */}
      <div className="shell" aria-hidden="true">
        <div className="railwrap">
          <div className="rail">
            <div className="rail-logo">
              <span className="rail-logo-short">TV</span>
            </div>
            {/* key={i} an toàn ở đây: danh sách placeholder cố định độ dài, không có dữ liệu
                thật/id để dùng làm key, và không bao giờ được thêm/bớt/sắp xếp lại lúc đang hiện
                (chỉ hiện 1 lần trong lúc chờ tải rồi unmount hẳn). */}
            {Array.from({ length: RAIL_TAB_COUNT }).map((_, i) => (
              <Skeleton
                // eslint-disable-next-line react/no-array-index-key
                key={i}
                className={cn(
                  BLOCK,
                  'my-0.5 ml-2.5 h-[52px] w-14 shrink-0 rounded-[10px] max-[720px]:mx-0.5 max-[720px]:my-0 max-[720px]:w-auto max-[720px]:flex-1',
                  i >= MOBILE_TAB_COUNT && 'max-[720px]:hidden',
                )}
              />
            ))}
          </div>
        </div>
        <main className="main">
          <div className="mb-5">
            <Skeleton className={cn(BLOCK, 'mb-2 h-6 w-[140px]')} />
            <Skeleton className={cn(BLOCK, 'h-3 w-[220px]')} />
          </div>
          <div className="grid gap-4">
            <Card>
              <Skeleton className={cn(BLOCK, 'h-4 w-[55%]')} />
              <Skeleton className={cn(BLOCK, 'h-[90px] w-full')} />
            </Card>
            <Card>
              <Skeleton className={cn(BLOCK, 'h-4 w-2/5')} />
              <div className="grid gap-2">
                <Skeleton className={cn(BLOCK, 'h-3 w-[92%]')} />
                <Skeleton className={cn(BLOCK, 'h-3 w-[78%]')} />
                <Skeleton className={cn(BLOCK, 'h-3 w-[85%]')} />
              </div>
            </Card>
          </div>
        </main>
      </div>
    </>
  )
}

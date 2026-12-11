import { cn } from '@/lib/utils'

/**
 * Đầu trang của mỗi màn: tiêu đề (h1), cụm hành động bên phải (tuỳ chọn), và dòng mô tả.
 * Mọi màn dùng chung component này để tiêu đề/khoảng cách thống nhất.
 *
 * Dòng mô tả nằm ở hàng riêng, rộng hết trang — nếu chung hàng với cụm hành động thì trên điện
 * thoại nó bị ép xuống 2–3 dòng, đẩy nội dung chính xuống thấp.
 */
export default function PageHeader({ title, description, children, actionsBelow = false, className }) {
  if (actionsBelow) {
    // Cụm hành động rộng (VD "Ôn tập (10)" + "+ Thêm câu" ở Câu giao tiếp): trên điện thoại xếp dưới
    // dòng mô tả để tiêu đề không bị gãy và mô tả không bị tách khỏi tiêu đề; từ sm trở lên nằm bên phải.
    return (
      <header
        className={cn('mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:gap-y-0', className)}
      >
        <h1 className="col-span-2 font-serif text-[22px] leading-tight font-semibold sm:col-span-1 sm:text-[26px]">
          {title}
        </h1>
        {description && <p className="col-span-2 text-[13px] text-muted-foreground sm:col-span-1">{description}</p>}
        {children && (
          <div className="col-span-2 mt-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-0">
            {children}
          </div>
        )}
      </header>
    )
  }
  return (
    <header className={cn('mb-5', className)}>
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 font-serif text-[22px] leading-tight font-semibold sm:text-[26px]">{title}</h1>
        {children && <div className="flex shrink-0 items-center gap-1">{children}</div>}
      </div>
      {description && <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>}
    </header>
  )
}

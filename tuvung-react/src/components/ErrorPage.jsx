import { cn } from '@/lib/utils'

/**
 * Khung chung cho các trang lỗi (404, 403, máy chủ lỗi, mất mạng…). Chỉ lo trình bày — nội dung và
 * nút bấm do nơi gọi truyền vào, để mỗi mã lỗi nói đúng điều người dùng cần làm tiếp.
 *
 * - `code`: số/nhãn lớn làm mốc thị giác (VD "404"); để trống với lỗi không có mã HTTP rõ ràng.
 * - `fullscreen`: chiếm cả màn hình (lỗi lúc mở app, chưa có khung điều hướng); mặc định nằm trong
 *   vùng nội dung, thanh điều hướng vẫn dùng được để tự đi chỗ khác.
 * - `actions`: các <Button>; nút đầu tiên là việc nên làm nhất.
 */
export default function ErrorPage({ code, icon, title, text, children, actions, fullscreen = false }) {
  return (
    <section
      aria-labelledby="error-page-title"
      className={cn(
        'mx-auto flex w-full max-w-md flex-col items-center px-4 text-center',
        fullscreen ? 'min-h-dvh justify-center py-10' : 'py-12 min-[721px]:py-20',
      )}
    >
      {code && (
        <p
          aria-hidden="true"
          className="font-serif text-6xl leading-none font-semibold tracking-tight text-primary/70 min-[400px]:text-7xl"
        >
          {code}
        </p>
      )}
      {icon && (
        <div aria-hidden="true" className={cn('text-4xl', code && 'mt-3')}>
          {icon}
        </div>
      )}
      <h1 id="error-page-title" className="mt-4 font-serif text-2xl font-semibold text-foreground">
        {title}
      </h1>
      {text && <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{text}</p>}
      {children}
      {actions && (
        <div className="mt-6 flex w-full flex-col gap-2.5 min-[400px]:w-auto min-[400px]:flex-row">{actions}</div>
      )}
    </section>
  )
}

import { cva } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-semibold whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] outline-none select-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/30 motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-xs hover:bg-primary/85',
        destructive: 'bg-destructive text-white shadow-xs hover:bg-destructive/85 focus-visible:ring-destructive/40',
        outline: 'border bg-secondary/60 text-foreground shadow-xs hover:border-primary/60 hover:bg-accent',
        // Hành động nguy hiểm nhưng KHÔNG phải nút chính của hộp thoại (VD "Xoá" ở cuối 1 dòng):
        // viền thường, chữ đỏ — không tô đỏ cả nút để danh sách dài không thành một cột đỏ.
        'outline-destructive':
          'border bg-secondary/60 text-destructive-foreground shadow-xs hover:border-destructive hover:bg-destructive/15',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
        // Nút icon "Xoá" trên 1 dòng: không viền, chữ đỏ.
        'ghost-destructive':
          'text-destructive-foreground hover:bg-destructive/15 hover:text-destructive-foreground focus-visible:ring-destructive/40',
        // Đáp án đúng / hành động xác nhận tích cực.
        success: 'bg-success text-background shadow-xs hover:bg-success/85',
        link: 'text-gold-text underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 py-2 has-[>svg]:px-3',
        // Màn cảm ứng (ngón tay): nút nhỏ cao 40px thay vì 32px — 32px dễ bấm trượt sang nút bên
        // cạnh (VD Sửa/Xoá đứng sát nhau). Chuột vẫn giữ cỡ gọn.
        sm: 'h-8 gap-1.5 rounded-md px-3 text-xs pointer-coarse:h-10 has-[>svg]:px-2.5',
        lg: 'h-12 rounded-lg px-6 text-base has-[>svg]:px-4',
        icon: 'size-10',
        'icon-sm': 'size-8 pointer-coarse:size-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

/**
 * Nút bấm chuẩn của app (shadcn/ui). `type` mặc định là "button" — khác <button> thuần (mặc định
 * "submit") — để nút nằm trong <form> không vô tình gửi form; nút gửi phải ghi rõ type="submit".
 * `loading` hiện vòng xoay và khoá nút trong lúc chờ.
 */
function Button({ className, variant, size, asChild = false, loading = false, disabled, children, type, ...props }) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      data-slot="button"
      data-size={size || 'default'}
      type={asChild ? undefined : type || 'button'}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading && <Loader2 className="animate-spin motion-reduce:animate-pulse" aria-hidden="true" />}
          {children}
        </>
      )}
    </Comp>
  )
}

export { Button, buttonVariants }

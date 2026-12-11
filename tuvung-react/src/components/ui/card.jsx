import { cn } from '@/lib/utils'

// min-w-0: thẻ thường là con của grid/flex — thiếu nó, nội dung không ngắt dòng được (đoạn mã, email
// dài) sẽ đẩy thẻ rộng hơn màn hình điện thoại.
function Card({ className, ...props }) {
  return (
    <div
      data-slot="card"
      className={cn(
        'flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-5 text-card-foreground shadow-sm',
        className,
      )}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        '@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 has-data-[slot=card-action]:grid-cols-[1fr_auto]',
        className,
      )}
      {...props}
    />
  )
}

/** `as` cho phép chọn đúng cấp tiêu đề (h2/h3) theo vị trí của thẻ trên trang. */
function CardTitle({ className, as: Comp = 'h3', ...props }) {
  return (
    <Comp
      data-slot="card-title"
      className={cn('font-serif text-lg leading-tight font-semibold', className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }) {
  return <p data-slot="card-description" className={cn('text-sm text-muted-foreground', className)} {...props} />
}

function CardAction({ className, ...props }) {
  return (
    <div
      data-slot="card-action"
      className={cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', className)}
      {...props}
    />
  )
}

function CardContent({ className, ...props }) {
  return <div data-slot="card-content" className={cn('', className)} {...props} />
}

function CardFooter({ className, ...props }) {
  return <div data-slot="card-footer" className={cn('flex flex-wrap items-center gap-2', className)} {...props} />
}

export { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle }

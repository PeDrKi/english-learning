import { cn } from '@/lib/utils'

/** 1 ô nhập trong form: nhãn + điều khiển + gợi ý/lỗi, xếp dọc với khoảng cách thống nhất. */
function Field({ className, ...props }) {
  return <div data-slot="field" className={cn('grid gap-2', className)} {...props} />
}

function FieldDescription({ className, ...props }) {
  return (
    <p
      data-slot="field-description"
      className={cn('text-xs leading-relaxed text-muted-foreground', className)}
      {...props}
    />
  )
}

function FieldError({ className, ...props }) {
  return (
    <p
      data-slot="field-error"
      role="alert"
      className={cn('text-sm text-destructive-foreground', className)}
      {...props}
    />
  )
}

export { Field, FieldDescription, FieldError }

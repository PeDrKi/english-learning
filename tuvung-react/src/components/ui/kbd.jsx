import { cn } from '@/lib/utils'

/** Nhãn phím tắt, VD <Kbd>Space</Kbd>. */
function Kbd({ className, ...props }) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-sm border bg-muted px-1 font-mono text-[11px] font-medium text-muted-foreground select-none',
        className,
      )}
      {...props}
    />
  )
}

export { Kbd }

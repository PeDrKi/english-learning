import { Progress as ProgressPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

/** `value` tính trên thang `max` (mặc định 100) — trình đọc màn hình đọc đúng số thật, VD 7/20. */
function Progress({ className, indicatorClassName, indicatorStyle, value, max = 100, ...props }) {
  const safeMax = max > 0 ? max : 100
  const pct = Math.max(0, Math.min(100, ((value || 0) / safeMax) * 100))
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={Math.max(0, Math.min(safeMax, value || 0))}
      max={safeMax}
      className={cn('relative h-2 w-full overflow-hidden rounded-full bg-secondary', className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn(
          'h-full w-full flex-1 rounded-full bg-primary transition-transform duration-300 motion-reduce:transition-none',
          indicatorClassName,
        )}
        style={{ ...indicatorStyle, transform: `translateX(-${100 - pct}%)` }}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }

import { cn } from '@/lib/utils'

function Empty({ className, ...props }) {
  return (
    <div
      data-slot="empty"
      className={cn(
        'flex min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-xl border border-dashed p-8 text-center text-balance',
        className,
      )}
      {...props}
    />
  )
}

function EmptyHeader({ className, ...props }) {
  return (
    <div data-slot="empty-header" className={cn('flex max-w-sm flex-col items-center gap-2', className)} {...props} />
  )
}

function EmptyMedia({ className, ...props }) {
  return (
    <div
      data-slot="empty-media"
      className={cn(
        "mb-1 flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-2xl text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-6",
        className,
      )}
      {...props}
    />
  )
}

function EmptyTitle({ className, as: Comp = 'h3', ...props }) {
  return <Comp data-slot="empty-title" className={cn('font-serif text-lg font-semibold', className)} {...props} />
}

function EmptyDescription({ className, ...props }) {
  return (
    <p
      data-slot="empty-description"
      className={cn('text-sm leading-relaxed text-muted-foreground', className)}
      {...props}
    />
  )
}

function EmptyContent({ className, ...props }) {
  return (
    <div
      data-slot="empty-content"
      className={cn('flex w-full max-w-sm min-w-0 flex-wrap items-center justify-center gap-2 text-sm', className)}
      {...props}
    />
  )
}

export { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle }

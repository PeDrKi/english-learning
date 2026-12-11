import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * <select> gốc của trình duyệt, khoác kiểu shadcn. Chọn bản "native" thay vì Select của Radix vì
 * app này dùng chủ yếu trên điện thoại: bộ chọn gốc của iOS/Android dễ bấm hơn một popover tự vẽ,
 * và đi kèm sẵn hỗ trợ trình đọc màn hình.
 */
function NativeSelect({ className, wrapperClassName, ...props }) {
  return (
    <div
      data-slot="native-select-wrapper"
      className={cn('group/native-select relative w-full has-[select:disabled]:opacity-50', wrapperClassName)}
    >
      <select
        data-slot="native-select"
        className={cn(
          'h-10 w-full min-w-0 appearance-none rounded-md border border-input bg-background/60 py-1 pr-9 pl-3 text-base text-foreground shadow-xs transition-[color,box-shadow,border-color] outline-none disabled:pointer-events-none disabled:cursor-not-allowed md:text-sm',
          'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40',
          'aria-invalid:border-destructive aria-invalid:ring-destructive/30',
          className,
        )}
        {...props}
      />
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground select-none"
        aria-hidden="true"
        data-slot="native-select-icon"
      />
    </div>
  )
}

function NativeSelectOption(props) {
  return <option data-slot="native-select-option" className="bg-card text-foreground" {...props} />
}

function NativeSelectOptGroup({ className, ...props }) {
  return <optgroup data-slot="native-select-optgroup" className={cn('bg-card text-foreground', className)} {...props} />
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption }

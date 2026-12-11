import { CircleCheck, Info, Loader2, OctagonX, TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Toaster as Sonner } from 'sonner'
import { useTheme } from '@/contexts/useTheme'
import { DESKTOP_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'

/** Vùng hiện thông báo nhanh (toast). Đặt 1 lần ở gốc app; gọi qua `useToast()`. */
function Toaster(props) {
  const { t } = useTranslation()
  const theme = useTheme()?.effectiveTheme
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  return (
    <Sonner
      theme={theme === 'light' ? 'light' : 'dark'}
      // Điện thoại: trên cùng (ở dưới sẽ đè thanh điều hướng và nút chấm điểm). Máy tính: góc dưới
      // phải — không che tiêu đề trang, đúng chỗ mắt quen tìm thông báo.
      position={isDesktop ? 'bottom-right' : 'top-center'}
      containerAriaLabel={t('common:toast.region')}
      className="toaster group"
      icons={{
        success: <CircleCheck className="size-4" />,
        info: <Info className="size-4" />,
        warning: <TriangleAlert className="size-4" />,
        error: <OctagonX className="size-4" />,
        loading: <Loader2 className="size-4 animate-spin" />,
      }}
      style={{
        '--normal-bg': 'var(--popover)',
        '--normal-text': 'var(--popover-foreground)',
        '--normal-border': 'var(--border)',
        '--border-radius': 'var(--radius)',
      }}
      {...props}
    />
  )
}

export { Toaster }

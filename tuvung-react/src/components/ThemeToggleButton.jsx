import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useTheme } from '../contexts/useTheme'

// Bấm để chuyển vòng: Theo hệ thống → Sáng → Tối → Theo hệ thống → ...
const NEXT_MODE = { system: 'light', light: 'dark', dark: 'system' }
const ICON = { system: Monitor, light: Sun, dark: Moon }
const LABEL_KEY = { system: 'shell:theme.mode.system', light: 'shell:theme.mode.light', dark: 'shell:theme.mode.dark' }

// `withLabel`: kèm chữ chế độ ("Sáng"/"Tối"/"Theo hệ thống") — ở bảng "Khác" trên điện thoại, một
// icon màn hình đứng một mình không cho biết nút này làm gì. Chữ chỉ hiện ở bố cục điện thoại; trên máy
// tính hàng nút dưới cùng của rail giữ dạng icon gọn như cũ.
export default function ThemeToggleButton({ className = '', withLabel = false }) {
  const { t } = useTranslation()
  const theme = useTheme()
  if (!theme) return null
  const { mode, effectiveTheme, setMode } = theme
  const Icon = ICON[mode]
  const modeLabel = t(LABEL_KEY[mode])
  const shown = effectiveTheme === 'light' ? t('shell:theme.shown.light') : t('shell:theme.shown.dark')

  return (
    <Button
      variant="ghost"
      size={withLabel ? 'sm' : 'icon'}
      className={cn(withLabel ? 'gap-1.5 text-sm' : 'rounded-full', className)}
      onClick={() => setMode(NEXT_MODE[mode])}
      aria-label={t('shell:theme.ariaLabel', { mode: modeLabel, shown })}
      title={t('shell:theme.title', { mode: modeLabel })}
    >
      <Icon aria-hidden="true" />
      {withLabel && <span className="hidden max-[720px]:inline">{modeLabel}</span>}
    </Button>
  )
}

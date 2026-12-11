import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { LANGUAGES, setLanguage } from '../i18n'

// Nút đổi ngôn ngữ giao diện: bấm để chuyển sang ngôn ngữ kế tiếp (hiện có 2: Việt ⇄ Anh).
// Hiện mã ngôn ngữ ĐANG dùng cạnh icon để biết trạng thái mà không cần mở menu.
export default function LanguageToggleButton({ className }) {
  const { t, i18n } = useTranslation()
  const index = Math.max(
    0,
    LANGUAGES.findIndex((l) => l.code === i18n.language),
  )
  const current = LANGUAGES[index]
  const next = LANGUAGES[(index + 1) % LANGUAGES.length]
  const label = t('common:language.switchTo', { current: current.label })

  return (
    <Button
      variant="ghost"
      size="sm"
      className={className}
      aria-label={label}
      title={label}
      onClick={() => setLanguage(next.code)}
    >
      <Languages aria-hidden="true" />
      <span className="font-semibold">{current.short}</span>
    </Button>
  )
}

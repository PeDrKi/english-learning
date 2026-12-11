import { Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function LoadingScreen() {
  const { t } = useTranslation()
  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center gap-3.5 text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="size-9 animate-spin text-primary motion-reduce:animate-pulse" aria-hidden="true" />
      <div className="text-sm">{t('common:status.loading')}</div>
    </div>
  )
}

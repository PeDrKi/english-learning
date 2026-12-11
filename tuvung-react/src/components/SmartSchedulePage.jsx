import { useTranslation } from 'react-i18next'
import { Card, CardTitle } from '@/components/ui/card'
import PageHeader from './PageHeader'
import SmartScheduleProgress from './SmartScheduleProgress'
import { PERSONAL_THRESHOLD } from '../lib/reviewSignals'

// Trang "Về lịch ôn thông minh" (/smart-schedule): có gì mới, lịch ôn xếp thế nào, dữ liệu nào được thu
// thập, ẩn danh và quyền tắt. Lời lẽ trung thực: hiện chỉ đang thu thập, lịch ôn riêng CHƯA bật.
export default function SmartSchedulePage() {
  const { t } = useTranslation()
  const list = (key) => {
    const items = t(key, { returnObjects: true })
    return Array.isArray(items) ? items : []
  }

  return (
    <div className="grid max-w-3xl gap-4">
      <PageHeader title={t('smart:page.title')} description={t('smart:page.description')} />

      <Card className="gap-2">
        <CardTitle as="h2">{t('smart:page.whatsNewTitle')}</CardTitle>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {list('smart:page.whatsNew').map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>

      <Card className="gap-2 border-primary/50">
        <CardTitle as="h2">{t('smart:page.statusTitle')}</CardTitle>
        <p className="text-sm">{t('smart:page.status')}</p>
      </Card>

      <SmartScheduleProgress />

      <Card className="gap-2">
        <CardTitle as="h2">{t('smart:page.howTitle')}</CardTitle>
        <p className="text-sm leading-relaxed">{t('smart:page.how')}</p>
      </Card>

      <Card className="gap-2">
        <CardTitle as="h2">{t('smart:page.personalTitle')}</CardTitle>
        <p className="text-sm leading-relaxed">{t('smart:page.personal', { threshold: PERSONAL_THRESHOLD })}</p>
      </Card>

      <Card className="gap-2">
        <CardTitle as="h2">{t('smart:page.dataTitle')}</CardTitle>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {list('smart:page.dataUsed').map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>

      <Card className="gap-2">
        <CardTitle as="h2">{t('smart:page.privacyTitle')}</CardTitle>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {list('smart:page.privacy').map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="text-[13px] text-muted-foreground">{t('smart:page.openSettings')}</p>
      </Card>
    </div>
  )
}

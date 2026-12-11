import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Card, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { useSettings } from '../contexts/useSettings'
import * as reviewLogApi from '../api/reviewLogApi'
import { personalProgress } from '../lib/reviewSignals'

/**
 * Tiến độ gom dữ liệu cho lịch ôn riêng (trang Thống kê). Chỉ đếm lượt chấm ở tab Học. Không bao giờ
 * nói lịch ôn riêng "đang chạy" — hiện CHƯA có, chỉ đang thu thập dữ liệu.
 */
export default function SmartScheduleProgress({ onLearnMore }) {
  const { t } = useTranslation()
  const enabled = useSettings()?.settings?.personalizationEnabled !== false
  const [summary, setSummary] = useState(null) // null = đang tải
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    reviewLogApi.getReviewSummary().then(({ data, error }) => {
      if (cancelled) return
      if (error) setFailed(true)
      else setSummary(data)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const p = summary ? personalProgress(summary.study_reviews, summary.threshold) : null
  return (
    <Card className="gap-2" aria-busy={!summary && !failed}>
      <CardTitle as="h2">{t('smart:progress.title')}</CardTitle>
      {failed ? (
        <p className="text-sm text-muted-foreground">{t('smart:progress.loadFailed')}</p>
      ) : p ? (
        <>
          <p className="text-sm font-medium">{t('smart:progress.count', { count: p.count, threshold: p.threshold })}</p>
          <Progress value={p.percent} aria-label={t('smart:progress.title')} />
          <p className="text-[13px] text-muted-foreground">
            {!enabled
              ? t('smart:progress.off')
              : p.reached
                ? t('smart:progress.reached', { threshold: p.threshold })
                : t('smart:progress.collecting')}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">…</p>
      )}
      {onLearnMore && (
        <button type="button" className="justify-self-start text-[13px] text-primary underline" onClick={onLearnMore}>
          {t('smart:progress.learnMore')}
        </button>
      )}
    </Card>
  )
}

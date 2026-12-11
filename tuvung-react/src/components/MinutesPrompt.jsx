import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Timer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSettings } from '../contexts/useSettings'
import { useToast } from '../contexts/useToast'
import { MINUTE_OPTIONS, markMinutesAsked, planForMinutes } from '../lib/dailyPlan'

// "Mỗi ngày bạn có mấy phút?" — hiện sau phiên học đầu tiên, cho người còn để số từ mới mặc định.
// Một chạm là app tự đặt số từ mới / thẻ ôn / mục tiêu vừa với quỹ thời gian (xem lib/dailyPlan.js).
// Nơi gọi quyết định có hiện hay không (shouldAskMinutes); trả lời hay bấm "Để sau" đều không hỏi lại.
export default function MinutesPrompt() {
  const { t } = useTranslation()
  const { updateSettings } = useSettings()
  const toast = useToast()
  const [open, setOpen] = useState(true)

  if (!open) return null

  function choose(minutes) {
    const plan = planForMinutes(minutes)
    updateSettings(plan)
    markMinutesAsked()
    toast(t('study:minutesPrompt.done', { minutes, count: plan.newCardsPerDay }), 'success')
    setOpen(false)
  }

  function later() {
    markMinutesAsked()
    setOpen(false)
  }

  return (
    <div
      role="region"
      aria-label={t('study:minutesPrompt.title')}
      className="mt-6 w-full rounded-lg border bg-card p-4 text-left"
    >
      <div className="flex items-start gap-3">
        <Timer className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{t('study:minutesPrompt.title')}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{t('study:minutesPrompt.body')}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 min-[400px]:grid-cols-5">
        {MINUTE_OPTIONS.map((m) => (
          <Button key={m} variant="outline" className="h-11 px-0" onClick={() => choose(m)}>
            {t('study:minutesPrompt.option', { count: m })}
          </Button>
        ))}
      </div>
      <div className="mt-2 flex justify-end">
        <Button variant="ghost" size="sm" onClick={later}>
          {t('study:minutesPrompt.later')}
        </Button>
      </div>
    </div>
  )
}

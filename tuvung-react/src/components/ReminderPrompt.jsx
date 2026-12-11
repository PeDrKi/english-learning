import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BellRing } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSettings } from '../contexts/useSettings'
import { useToast } from '../contexts/useToast'
import * as pushApi from '../api/pushApi'
import { currentPushSubscription, notificationPermission, pushSupported } from '../lib/push'
import { dismissReminderPrompt, reminderPromptDismissed, turnOnReminder } from '../lib/reminder'
import { STUDY_DEFAULTS } from '../lib/studyQueue'

// Lời mời bật nhắc học, hiện ngay sau khi học xong một phiên.
//
// Trước đây nhắc học chỉ nằm trong hộp Cài đặt — ai không mở Cài đặt thì không bao giờ biết có.
// Chọn đúng lúc vừa học xong: người học đang có cảm giác "xong việc hôm nay", câu hỏi "mai nhắc
// bạn nhé?" hợp lẽ nhất, và quyền thông báo được xin vì họ chủ động bấm — không xin lúc vừa mở app.
//
// Chỉ hiện khi bật được thật: máy chủ có khoá VAPID, trình duyệt hỗ trợ, chưa bị chặn quyền, tài
// khoản chưa bật nhắc (hoặc đã bật nhưng máy này chưa đăng ký), và người dùng chưa từng bấm "Không".
export default function ReminderPrompt() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const toast = useToast()
  const hour = settings?.reminderHour ?? STUDY_DEFAULTS.reminderHour
  const [state, setState] = useState(null) // null = chưa biết / không hiện; { key } = hiện lời mời
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (reminderPromptDismissed() || !pushSupported() || notificationPermission() === 'denied') return
      const [{ data }, sub] = await Promise.all([pushApi.getPushPublicKey(), currentPushSubscription()])
      if (cancelled || !data?.enabled) return
      if (sub && settings?.reminderEnabled) return // đã bật trên máy này rồi
      setState({ key: data.public_key })
    })()
    return () => {
      cancelled = true
    }
    // Chỉ quyết định một lần khi màn hiện ra — không bật/tắt lời mời theo từng thay đổi cài đặt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!state) return null

  async function accept() {
    if (busy) return
    setBusy(true)
    try {
      const result = await turnOnReminder(state.key)
      if (result === 'save_failed') {
        // Lỗi tạm thời phía máy chủ → giữ lời mời để bấm lại.
        toast(t('settings:reminder.saveFailed'), 'error')
        return
      }
      if (result === 'ok') {
        updateSettings({ reminderEnabled: true, reminderHour: hour })
        toast(t('settings:reminder.on', { hour }), 'success')
      } else {
        // Bị chặn quyền / trình duyệt không nhận được thông báo: hỏi lại cũng vô ích — lần sau khỏi hiện.
        dismissReminderPrompt()
        toast(t(result === 'denied' ? 'settings:reminder.denied' : 'settings:reminder.unsupported'), 'error')
      }
      setState(null)
    } finally {
      setBusy(false)
    }
  }

  function decline() {
    dismissReminderPrompt()
    setState(null)
  }

  return (
    <div
      role="region"
      aria-label={t('study:reminderPrompt.title')}
      className="mt-6 w-full rounded-lg border bg-card p-4 text-left"
    >
      <div className="flex items-start gap-3">
        <BellRing className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{t('study:reminderPrompt.title')}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            {t('study:reminderPrompt.body', { hour })}
          </p>
        </div>
      </div>
      {/* Điện thoại: nút xếp dọc, rộng hết khung cho dễ bấm bằng ngón cái. */}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" disabled={busy} onClick={decline}>
          {t('study:reminderPrompt.decline')}
        </Button>
        <Button disabled={busy} onClick={accept}>
          {t('study:reminderPrompt.accept', { hour })}
        </Button>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useSettings } from '../contexts/useSettings'
import { useToast } from '../contexts/useToast'
import * as pushApi from '../api/pushApi'
import { currentPushSubscription, disablePush, notificationPermission, pushSupported } from '../lib/push'
import { turnOnReminder } from '../lib/reminder'
import { SESSION_SIZES, STUDY_DEFAULTS, estimateMinutes } from '../lib/studyQueue'
import { MINUTE_OPTIONS, estimateDailyMinutes, planForMinutes } from '../lib/dailyPlan'
import { goToTab } from '../lib/navigate'
import SmartScheduleSettings from './SmartScheduleSettings'

// Giới hạn khớp với backend (settings.js) — vượt ra ngoài server sẽ từ chối.
const RANGES = {
  newCardsPerDay: [0, 200],
  dailyGoal: [1, 500],
  reviewsPerDay: [10, 1000],
}

const HOURS = Array.from({ length: 24 }, (_, i) => i)

const clamp = (value, [min, max]) => Math.max(min, Math.min(max, Math.round(Number(value)) || 0))

export default function SettingsModal({ onClose }) {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const toast = useToast()
  const current = { ...STUDY_DEFAULTS, ...settings }
  const [newCards, setNewCards] = useState(current.newCardsPerDay)
  const [sessionSize, setSessionSize] = useState(current.sessionSize)
  const [dailyGoal, setDailyGoal] = useState(current.dailyGoal)
  const [reviewsPerDay, setReviewsPerDay] = useState(current.reviewsPerDay)
  const [reminderHour, setReminderHour] = useState(current.reminderHour)
  // `null` = chưa biết (đang hỏi máy chủ/trình duyệt) → chưa vẽ phần nhắc học, tránh nhấp nháy.
  const [push, setPush] = useState(null) // { available, subscribed } | null
  const [pushBusy, setPushBusy] = useState(false)

  // Phần nhắc học chỉ hiện khi CẢ HAI phía sẵn sàng: máy chủ đã cấu hình khoá VAPID, và trình
  // duyệt này hỗ trợ thông báo đẩy (iOS chỉ hỗ trợ khi app đã được cài vào màn hình chính).
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!pushSupported()) {
        if (!cancelled) setPush({ available: false, subscribed: false })
        return
      }
      const [{ data }, sub] = await Promise.all([pushApi.getPushPublicKey(), currentPushSubscription()])
      if (!cancelled)
        setPush({
          available: Boolean(data?.enabled),
          subscribed: Boolean(sub),
          key: data?.public_key,
          blocked: notificationPermission() === 'denied',
        })
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Bật/tắt nhắc trên CHÍNH thiết bị này. Quyền thông báo chỉ được xin ngay tại đây — lúc người
  // dùng chủ động bấm — chứ không xin lúc vừa mở app.
  async function toggleReminder(nextOn) {
    if (pushBusy) return
    setPushBusy(true)
    try {
      if (nextOn) {
        const result = await turnOnReminder(push.key)
        if (result === 'denied') {
          // Ghi lại trạng thái bị chặn để giao diện chỉ đường mở lại, chứ không chỉ hiện một
          // thông báo rồi để nguyên cái nút bấm vào không ăn gì.
          setPush((p) => ({ ...p, blocked: true }))
          toast(t('settings:reminder.denied'), 'error')
          return
        }
        if (result === 'unsupported') {
          toast(t('settings:reminder.unsupported'), 'error')
          return
        }
        if (result === 'save_failed') {
          toast(t('settings:reminder.saveFailed'), 'error')
          return
        }
        setPush((p) => ({ ...p, subscribed: true, blocked: false }))
        updateSettings({ reminderEnabled: true, reminderHour: Number(reminderHour) })
        toast(t('settings:reminder.on', { hour: Number(reminderHour) }), 'success')
      } else {
        const endpoint = await disablePush()
        if (endpoint) await pushApi.unsubscribePush(endpoint)
        setPush((p) => ({ ...p, subscribed: false }))
        updateSettings({ reminderEnabled: false })
      }
    } finally {
      setPushBusy(false)
    }
  }

  // Gửi thử: xác nhận cả chuỗi (máy chủ → dịch vụ push → service worker → thông báo) chạy được
  // trên MÁY NÀY, thay vì bật rồi đợi tới giờ mới biết. Trên máy tính còn nhiều thứ chặn thông báo
  // ngoài tầm với của app (Windows Focus Assist, chế độ tập trung, Chrome không chạy nền).
  async function sendTest() {
    if (pushBusy) return
    setPushBusy(true)
    try {
      const { error } = await pushApi.sendTestPush()
      toast(error ? t('settings:reminder.testFailed') : t('settings:reminder.testSent'), error ? 'error' : 'success')
    } finally {
      setPushBusy(false)
    }
  }

  function applyMinutes(minutes) {
    const plan = planForMinutes(minutes)
    setNewCards(plan.newCardsPerDay)
    setReviewsPerDay(plan.reviewsPerDay)
    setDailyGoal(plan.dailyGoal)
  }

  function handleSave(e) {
    e.preventDefault()
    updateSettings({
      newCardsPerDay: clamp(newCards, RANGES.newCardsPerDay),
      sessionSize: Number(sessionSize),
      dailyGoal: clamp(dailyGoal, RANGES.dailyGoal),
      reviewsPerDay: clamp(reviewsPerDay, RANGES.reviewsPerDay),
      reminderHour: Number(reminderHour),
    })
    onClose()
  }

  // Trạng thái "đang bật" phải đúng ở CẢ HAI phía: máy này có đăng ký, và tài khoản đang bật nhắc.
  // Tắt nhắc ở điện thoại là tắt cho cả tài khoản — nếu chỉ nhìn vào đăng ký của trình duyệt thì
  // máy tính vẫn hiện "đang bật" trong khi thực tế không còn lời nhắc nào được gửi.
  const reminderOn = Boolean(push?.subscribed) && Boolean(current.reminderEnabled)

  // Giá trị đang lưu có thể không nằm trong danh sách gợi ý (đặt từ thiết bị khác/bản cũ) — vẫn
  // phải hiện đúng nó thay vì lặng lẽ đổi sang lựa chọn đầu tiên.
  const sizeOptions = SESSION_SIZES.includes(Number(sessionSize))
    ? SESSION_SIZES
    : [...SESSION_SIZES, Number(sessionSize)].toSorted((a, b) => a - b)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('settings:title')}</DialogTitle>
          <DialogDescription>{t('settings:description')}</DialogDescription>
        </DialogHeader>
        {/* noValidate: giá trị ngoài khoảng được kẹp lại lúc lưu, không chặn bằng bong bóng lỗi của trình duyệt. */}
        <form className="grid gap-4" onSubmit={handleSave} noValidate>
          {/* Chọn theo SỐ PHÚT: điền sẵn 3 ô bên dưới cho vừa (xem lib/dailyPlan.js), vẫn sửa tay được. */}
          <Field>
            <Label id="minutes-label">{t('settings:minutes.title')}</Label>
            <div
              className="grid grid-cols-3 gap-2 min-[400px]:grid-cols-5"
              role="group"
              aria-labelledby="minutes-label"
            >
              {MINUTE_OPTIONS.map((m) => (
                <Button key={m} type="button" variant="outline" className="h-10 px-0" onClick={() => applyMinutes(m)}>
                  {t('settings:minutes.option', { count: m })}
                </Button>
              ))}
            </div>
          </Field>
          <Field>
            <Label htmlFor="session-size-input">{t('settings:sessionSize')}</Label>
            <NativeSelect id="session-size-input" value={sessionSize} onChange={(e) => setSessionSize(e.target.value)}>
              {sizeOptions.map((n) => (
                <NativeSelectOption key={n} value={n}>
                  {t('settings:sessionSizeOption', { count: n, minutes: estimateMinutes(n) })}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <Field>
            <Label htmlFor="daily-goal-input">{t('settings:dailyGoal')}</Label>
            <Input
              id="daily-goal-input"
              type="number"
              inputMode="numeric"
              min={RANGES.dailyGoal[0]}
              max={RANGES.dailyGoal[1]}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(e.target.value)}
            />
          </Field>
          <Field>
            <Label htmlFor="new-cards-input">{t('settings:newCardsPerDay')}</Label>
            <Input
              id="new-cards-input"
              type="number"
              inputMode="numeric"
              min={RANGES.newCardsPerDay[0]}
              max={RANGES.newCardsPerDay[1]}
              value={newCards}
              onChange={(e) => setNewCards(e.target.value)}
              aria-describedby="new-cards-hint"
            />
            <FieldDescription id="new-cards-hint">
              {t('settings:minutes.estimate', {
                minutes: estimateDailyMinutes(clamp(newCards, RANGES.newCardsPerDay)),
              })}
            </FieldDescription>
          </Field>
          <Field>
            <Label htmlFor="reviews-per-day-input">{t('settings:reviewsPerDay')}</Label>
            <Input
              id="reviews-per-day-input"
              type="number"
              inputMode="numeric"
              min={RANGES.reviewsPerDay[0]}
              max={RANGES.reviewsPerDay[1]}
              value={reviewsPerDay}
              onChange={(e) => setReviewsPerDay(e.target.value)}
              aria-describedby="reviews-per-day-hint"
            />
            <FieldDescription id="reviews-per-day-hint">{t('settings:reviewsPerDayHint')}</FieldDescription>
          </Field>
          {/* Nhắc học — chỉ hiện khi máy chủ đã bật và trình duyệt này nhận được thông báo. */}
          {push?.available && (
            <Field className="border-t pt-4">
              <Label htmlFor="reminder-hour-input">{t('settings:reminder.title')}</Label>
              <div className="flex flex-wrap items-center gap-2.5">
                <NativeSelect
                  id="reminder-hour-input"
                  // Phải thu hẹp CẢ khung bọc: mũi tên được đặt theo khung bọc, chỉ thu hẹp
                  // riêng <select> thì mũi tên bị bỏ lại tít bên phải, cách xa ô chọn.
                  wrapperClassName="w-auto"
                  className="w-auto"
                  value={reminderHour}
                  onChange={(e) => setReminderHour(e.target.value)}
                >
                  {HOURS.map((h) => (
                    <NativeSelectOption key={h} value={h}>
                      {t('settings:reminder.hourOption', { hour: h })}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <Button
                  type="button"
                  variant={reminderOn ? 'outline' : 'default'}
                  disabled={pushBusy || (push.blocked && !reminderOn)}
                  aria-pressed={reminderOn}
                  onClick={() => toggleReminder(!reminderOn)}
                >
                  {reminderOn ? t('settings:reminder.turnOff') : t('settings:reminder.turnOn')}
                </Button>
                {/* Chỉ có ích khi đã bật — gửi thử lúc chưa đăng ký thì chắc chắn không tới. */}
                {reminderOn && (
                  <Button type="button" variant="ghost" disabled={pushBusy} onClick={sendTest}>
                    {t('settings:reminder.test')}
                  </Button>
                )}
              </div>
              <FieldDescription>
                {push.blocked && !reminderOn
                  ? t('settings:reminder.blockedHint')
                  : reminderOn
                    ? t('settings:reminder.hintOn')
                    : t('settings:reminder.hintOff')}
              </FieldDescription>
            </Field>
          )}
          <SmartScheduleSettings
            onLearnMore={() => {
              onClose()
              goToTab('smart')
            }}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit">{t('common:actions.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

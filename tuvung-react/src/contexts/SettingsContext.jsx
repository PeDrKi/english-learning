import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from './useAuth'
import { useToast } from './useToast'
import * as settingsApi from '../api/settingsApi'
import i18n from '../i18n'
import { apiErrorMessage } from '../lib/apiErrors'
import { SettingsContext } from './useSettings'
import { STUDY_DEFAULTS } from '../lib/studyQueue'

// Múi giờ của máy đang dùng. Trình duyệt quá cũ không có Intl → để máy chủ giữ giá trị cũ.
function localTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined
  } catch {
    return undefined
  }
}

// Lịch ôn thông minh: mặc định BẬT; `mlNoticeSeenAt` null = chưa bấm "Đã hiểu" ở thông báo giới thiệu.
const DEFAULT_SETTINGS = { ...STUDY_DEFAULTS, personalizationEnabled: true, mlNoticeSeenAt: null }

// Dòng từ BE (snake_case) → settings của app. Field thiếu (BE bản cũ) → giá trị mặc định.
const fromServer = (data) => ({
  newCardsPerDay: data.new_cards_per_day ?? DEFAULT_SETTINGS.newCardsPerDay,
  sessionSize: data.session_size ?? DEFAULT_SETTINGS.sessionSize,
  dailyGoal: data.daily_goal ?? DEFAULT_SETTINGS.dailyGoal,
  reviewsPerDay: data.reviews_per_day ?? DEFAULT_SETTINGS.reviewsPerDay,
  reminderEnabled: data.reminder_enabled ?? DEFAULT_SETTINGS.reminderEnabled,
  reminderHour: data.reminder_hour ?? DEFAULT_SETTINGS.reminderHour,
  personalizationEnabled: data.personalization_enabled ?? DEFAULT_SETTINGS.personalizationEnabled,
  mlNoticeSeenAt: data.ml_notice_seen_at ?? null,
})

export function SettingsProvider({ children }) {
  const { user } = useAuth()
  const toast = useToast()
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  // Đã tải xong cài đặt của user nào — để chỉ hiện thông báo "lịch ôn thông minh" khi CHẮC CHẮN người
  // học chưa xem (lỗi tải / đang tải thì không hiện).
  const [loadedFor, setLoadedFor] = useState(null)

  // Nạp cài đặt từ máy chủ mỗi khi đổi user — đồng bộ qua mọi thiết bị, không còn lưu
  // ở localStorage riêng từng trình duyệt như trước. Đây là 1 lần gọi mạng thật sự (side
  // effect với hệ thống ngoài) nên cần useEffect, không thể suy ra được trong lúc render.
  useEffect(() => {
    if (!user) return
    let cancelled = false
    settingsApi.getUserSettings(user.id).then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        // Lỗi tải (VD: mất mạng) → dùng tạm giá trị mặc định, không chặn app.
        setSettings(DEFAULT_SETTINGS)
        return
      }
      setSettings(data ? fromServer(data) : DEFAULT_SETTINGS)
      setLoadedFor(user.id)
    })
    return () => {
      cancelled = true
    }
  }, [user, toast])

  const updateSettings = useCallback(
    async (patch) => {
      const next = { ...settings, ...patch }
      setSettings(next)
      if (!user) return
      const { error } = await settingsApi.upsertUserSettings({
        new_cards_per_day: next.newCardsPerDay,
        session_size: next.sessionSize,
        daily_goal: next.dailyGoal,
        reviews_per_day: next.reviewsPerDay,
        reminder_enabled: next.reminderEnabled,
        reminder_hour: next.reminderHour,
        // Múi giờ gửi theo MÁY ĐANG DÙNG: người học bay sang múi giờ khác thì lời nhắc đi theo họ.
        reminder_tz: localTimeZone(),
        personalization_enabled: next.personalizationEnabled,
        ml_notice_seen_at: next.mlNoticeSeenAt || undefined,
      })
      if (error) toast(i18n.t('shell:toast.settingsSaveFailed', { message: apiErrorMessage(error) }), 'error')
    },
    [settings, user, toast],
  )

  // useMemo để value object chỉ đổi identity khi settings thật sự đổi — tránh mọi consumer của
  // useSettings() re-render oan khi 1 context/component không liên quan re-render.
  const loaded = !!user && loadedFor === user.id
  const value = useMemo(() => ({ settings, updateSettings, loaded }), [settings, updateSettings, loaded])

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

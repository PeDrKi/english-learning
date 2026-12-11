import { useState } from 'react'
import { cn } from '@/lib/utils'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { GRADE_INFO } from '../lib/grades'
import { STUDY_DEFAULTS, estimateMinutes } from '../lib/studyQueue'
import { shouldAskMinutes } from '../lib/dailyPlan'
import { useSettings } from '../contexts/useSettings'
import { MOTION } from '../lib/motion'
import ReminderPrompt from './ReminderPrompt'
import MinutesPrompt from './MinutesPrompt'

// Màu chip theo mức chấm. "Khó" dùng chữ vàng trên viền thường (không tô nền) để phân biệt với "Dễ".
const CHIP = {
  again: { variant: 'destructive' },
  hard: { variant: 'outline', className: 'text-gold-text' },
  good: { variant: 'success' },
  easy: { variant: 'warning' },
}

// Màn tóm tắt khi vừa học xong 1 PHIÊN. Thông điệp khích lệ CỐ Ý trung lập/động viên ngay cả khi
// phần lớn chấm "Quên" — SRS coi việc quên là bình thường, không phải một "thất bại" cần chê.
// Nếu hôm nay còn thẻ: nút chính là "Học thêm N thẻ" (1 phiên ngắn nữa) — mời, không ép: dừng ở
// đây vẫn là "hoàn thành", không phải bỏ dở.
export default function StudySessionComplete({
  sessionGrades,
  remainingToday,
  nextSize,
  onContinue,
  reviewsToday,
  dailyGoal,
  streak,
  onViewStats,
}) {
  const settings = useSettings()?.settings
  // Quyết định một lần khi màn hiện ra — trả lời xong thì lời hỏi tự ẩn, không nhảy sang lời mời khác.
  const [askMinutes] = useState(() =>
    shouldAskMinutes(settings?.newCardsPerDay ?? STUDY_DEFAULTS.newCardsPerDay, STUDY_DEFAULTS.newCardsPerDay),
  )
  const { t } = useTranslation()
  const againHard = (sessionGrades[0] || 0) + (sessionGrades[1] || 0)
  const goodEasy = (sessionGrades[2] || 0) + (sessionGrades[3] || 0)
  const reviewed = againHard + goodEasy
  const message =
    goodEasy > 0 && againHard === 0
      ? t('study:complete.messageGreat')
      : goodEasy >= againHard
        ? t('study:complete.messageSteady')
        : t('study:complete.messageEncourage')
  const goalReached = reviewsToday >= dailyGoal

  return (
    <div className={cn('mx-auto flex max-w-[440px] flex-col items-center px-5 py-10 text-center', MOTION.stagger)}>
      <div className="mb-2 text-[44px] leading-none" aria-hidden="true">
        {/* span riêng: thẻ div ngoài đã nhận hiệu ứng "hiện dần" của danh sách. */}
        <span className={cn('inline-block', MOTION.celebrate)}>🎉</span>
      </div>
      <h2 className="font-serif text-xl leading-tight font-semibold">{t('study:complete.title')}</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">{t('study:complete.reviewed', { count: reviewed })}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {GRADE_INFO.map(
          (g) =>
            sessionGrades[g.q] > 0 && (
              <Badge
                key={g.q}
                variant={CHIP[g.cls].variant}
                className={`px-3 py-1.5 font-bold ${CHIP[g.cls].className || ''}`}
              >
                {t(g.labelKey)} · {sessionGrades[g.q]}
              </Badge>
            ),
        )}
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{message}</p>
      <p className="mt-4 text-[13px] text-muted-foreground">
        {goalReached
          ? t('study:complete.goalReached', { done: reviewsToday, goal: dailyGoal })
          : t('study:complete.goalRemaining', {
              done: reviewsToday,
              goal: dailyGoal,
              count: dailyGoal - reviewsToday,
            })}
      </p>
      {streak > 0 && <p className="mt-1 text-[13px] font-semibold">{t('study:complete.streak', { count: streak })}</p>}
      {/* Điện thoại: nút xếp dọc, rộng hết khung để dễ bấm bằng ngón cái. */}
      <div className="mt-4 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap">
        {remainingToday > 0 && (
          <Button className="h-auto min-h-10 whitespace-normal" onClick={onContinue}>
            {t('study:complete.continue', { count: nextSize, minutes: estimateMinutes(nextSize) })}
          </Button>
        )}
        <Button variant="ghost" onClick={onViewStats}>
          {t('study:complete.viewStats')}
        </Button>
      </div>
      {remainingToday > 0 && (
        <p className="mt-3.5 text-[13px] text-muted-foreground">
          {t('study:complete.remainingToday', { count: remainingToday })}
        </p>
      )}
      {/* Mỗi lần chỉ một lời mời: hỏi số phút trước (ảnh hưởng tới việc học), nhắc học để lần sau. */}
      {askMinutes ? <MinutesPrompt /> : <ReminderPrompt />}
    </div>
  )
}

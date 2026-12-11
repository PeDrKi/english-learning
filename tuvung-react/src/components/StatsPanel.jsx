import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Card, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'
import { useData } from '../contexts/useData'
import { useDueToday } from '../hooks/useDueToday'
import { useAuth } from '../contexts/useAuth'
import { useToast } from '../contexts/useToast'
import {
  computeMasteryBuckets,
  computeStreak,
  computeDailyActivity,
  computeQuizAccuracy,
  computeTopMissedWords,
  LEARNED_STUDY_COUNT,
  wordStatus,
  weekdayLabel,
} from '../lib/stats'
import { streakMessage, claimNewMilestone, milestoneCelebrationText } from '../lib/streak'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import SmartScheduleProgress from './SmartScheduleProgress'
import { MOTION } from '../lib/motion'
import { useCountUp } from '../hooks/useCountUp'

export default function StatsPanel({ onSelectTab }) {
  const { t } = useTranslation()
  const { decks, words, reviewDays } = useData()
  const dueCount = useDueToday()
  const { user } = useAuth()
  const toast = useToast()

  const buckets = useMemo(() => computeMasteryBuckets(words), [words])
  const streak = useMemo(() => computeStreak(reviewDays), [reviewDays])
  const activity = useMemo(() => computeDailyActivity(reviewDays, 7), [reviewDays])
  const quiz = useMemo(() => computeQuizAccuracy(words), [words])
  const topMissed = useMemo(() => computeTopMissedWords(words), [words])
  const maxActivity = Math.max(1, ...activity.map((a) => a.count))

  // Ăn mừng khi chuỗi VỪA đạt 1 mốc mới (3/7/30/100/365 ngày) — chỉ 1 lần cho mỗi mốc, mỗi người
  // dùng (xem claimNewMilestone: tự nhớ qua localStorage nên không lặp lại mỗi lần mở tab Thống
  // kê). Chạy sau khi streak đổi, không phải mỗi lần render.
  useEffect(() => {
    const milestone = claimNewMilestone(streak, user?.id)
    if (milestone) toast(milestoneCelebrationText(milestone), 'success')
  }, [streak, user?.id, toast])

  const deckProgress = useMemo(() => {
    return decks
      .map((d) => {
        const deckWords = words.filter((w) => w.deck_id === d.id)
        const mastered = deckWords.filter((w) => wordStatus(w) === 'mastered').length
        return {
          ...d,
          total: deckWords.length,
          mastered,
          pct: deckWords.length ? Math.round((mastered / deckWords.length) * 100) : 0,
        }
      })
      .filter((d) => d.total > 0)
      .sort((a, b) => b.total - a.total)
  }, [decks, words])

  if (words.length === 0) {
    return (
      <>
        <Header />
        <EmptyState
          icon="📊"
          title={t('stats:empty.title')}
          sub={t('stats:empty.description')}
          actionLabel={t('stats:empty.action')}
          onAction={() => onSelectTab?.('add')}
        />
      </>
    )
  }

  return (
    <>
      <Header />

      {/* Vùng nội dung rộng (máy tính): số liệu chính trải hết hàng, các thẻ bên dưới chia 2 cột. */}
      <div className="grid items-start gap-4 @4xl/main:grid-cols-2">
        <div className="@4xl/main:col-span-2">
          <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-4', MOTION.stagger)}>
            <StatCard icon="🔥" value={streak} label={t('stats:cards.streak')} highlight={streak > 0} />
            <StatCard icon="📚" value={words.length} label={t('stats:cards.totalWords')} />
            <StatCard icon="✅" value={buckets.mastered} label={t('stats:cards.mastered')} />
            <StatCard icon="⏰" value={dueCount} label={t('stats:cards.dueToday')} attention={dueCount > 0} />
          </div>
          <div className="mt-3 text-center text-[13px] text-muted-foreground">{streakMessage(streak)}</div>
        </div>

        <SmartScheduleProgress onLearnMore={() => onSelectTab?.('smart')} />

        <Card>
          <CardTitle as="h2">{t('stats:activity.title')}</CardTitle>
          {/* Biểu đồ cột tự vẽ — thành phần đặc thù của app, giữ class + CSS cũ. */}
          <div className="activity-chart">
            {activity.map((a) => (
              <div className="activity-col" key={a.key}>
                <div className="activity-bar-track">
                  <div
                    className={cn('activity-bar-fill', MOTION.growY)}
                    style={{ height: `${(a.count / maxActivity) * 100}%` }}
                    title={t('stats:activity.reviews', { count: a.count })}
                  />
                </div>
                <div className="activity-count">{a.count > 0 ? a.count : ''}</div>
                <div className="activity-label">{weekdayLabel(a.weekday)}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardTitle as="h2">{t('stats:mastery.title')}</CardTitle>
          {/* Thanh xếp chồng 3 đoạn tự vẽ — đặc thù của app (Progress chỉ có 1 đoạn), giữ class + CSS cũ. */}
          <div>
            <div className="mastery-bar">
              <div className="mastery-seg mastery-mastered" style={{ flex: buckets.mastered || 0.0001 }} />
              <div className="mastery-seg mastery-learning" style={{ flex: buckets.learning || 0.0001 }} />
              <div className="mastery-seg mastery-new" style={{ flex: buckets.new || 0.0001 }} />
            </div>
            <div className="mastery-legend">
              <span>
                <i className="dot mastery-mastered" /> {t('stats:mastery.mastered', { value: buckets.mastered })}
              </span>
              <span>
                <i className="dot mastery-learning" /> {t('stats:mastery.learning', { value: buckets.learning })}
              </span>
              <span>
                <i className="dot mastery-new" /> {t('stats:mastery.new', { value: buckets.new })}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {t('stats:mastery.hint', { min: LEARNED_STUDY_COUNT, max: LEARNED_STUDY_COUNT - 1 })}
            </p>
          </div>
        </Card>

        {quiz.total > 0 && (
          <Card>
            <CardTitle as="h2">{t('stats:quiz.title')}</CardTitle>
            <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
              <div className="font-serif text-4xl font-bold text-gold-text">{quiz.pct}%</div>
              <div className="text-[13px] text-muted-foreground">
                {t('stats:quiz.summary', { correct: quiz.correct, total: quiz.total })}
              </div>
            </div>
            {/* Những từ hay sai nhất — để biết nên luyện lại từ nào, chứ không chỉ biết tỉ lệ chung. */}
            {topMissed.length > 0 && (
              <div className="mt-4 border-t pt-3.5">
                <div className="mb-2 text-sm font-medium">{t('stats:quiz.missedTitle')}</div>
                <ul className="grid gap-1.5">
                  {topMissed.map((m) => (
                    <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <span className="min-w-0 font-medium break-words">{m.word}</span>
                      <span className="text-[13px] text-muted-foreground">
                        {t('stats:quiz.missedItem', { wrong: m.wrong, total: m.total })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        )}

        {deckProgress.length > 0 && (
          <Card>
            <CardTitle as="h2">{t('stats:decks.title')}</CardTitle>
            <div className="grid gap-4">
              {deckProgress.map((d) => (
                <div key={d.id}>
                  <div className="mb-2 flex items-center gap-2 text-sm">
                    <span className="size-3 shrink-0 rounded-full" style={{ background: d.color }} />
                    <span id={`deck-progress-name-${d.id}`} className="min-w-0 flex-1 font-semibold break-words">
                      {d.name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {d.mastered}/{d.total}
                    </span>
                  </div>
                  {/* Màu thanh là màu chủ đề do người dùng chọn — truyền qua biến CSS vì Progress
                      không nhận style cho phần chỉ báo. */}
                  <Progress
                    value={d.pct}
                    aria-labelledby={`deck-progress-name-${d.id}`}
                    className="bg-background"
                    indicatorClassName="bg-(--deck-color) motion-reduce:transition-none"
                    style={{ '--deck-color': d.color }}
                  />
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </>
  )
}

function StatCard({ icon, value, label, highlight, attention }) {
  const shown = useCountUp(value)
  return (
    <Card
      className={cn(
        'items-center gap-1.5 px-3 py-4 text-center',
        highlight && 'border-primary bg-linear-to-b from-primary/15 to-transparent',
        attention && 'border-destructive',
      )}
    >
      <div className="text-xl leading-none">{icon}</div>
      <div data-slot="stat-value" className="font-serif text-[26px] leading-none font-bold">
        {shown}
      </div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </Card>
  )
}

function Header() {
  const { t } = useTranslation()
  return <PageHeader title={t('stats:header.title')} description={t('stats:header.description')} />
}

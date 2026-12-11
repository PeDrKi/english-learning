import { cn } from '@/lib/utils'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Activity, BookOpen, RefreshCw, Repeat, Users } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import * as adminApi from '../api/adminApi'
import { apiErrorMessage } from '../lib/apiErrors'
import { formatCompact, formatNumber, formatTime } from '../lib/format'
import EmptyState from './EmptyState'
import { MOTION } from '../lib/motion'
import { useCountUp } from '../hooks/useCountUp'

// Nhãn trục: 12500 → "12,5 N" để không tràn lề trên màn hẹp.
const compact = (n) => (n >= 10000 ? formatCompact(n) : formatNumber(n))
// 'YYYY-MM-DD' → 'DD/MM' (cắt chuỗi, không qua Date để khỏi lệch ngày theo múi giờ máy xem).
const shortDate = (date) => `${date.slice(8, 10)}/${date.slice(5, 7)}`

const CHARTS = [
  {
    key: 'active_users',
    i18nBase: 'admin:overview.charts.activeUsers',
    color: 'var(--chart-2)',
    type: 'area',
  },
  {
    key: 'reviews',
    i18nBase: 'admin:overview.charts.reviews',
    color: 'var(--chart-1)',
    type: 'bar',
  },
  {
    key: 'new_users',
    i18nBase: 'admin:overview.charts.newUsers',
    color: 'var(--chart-3)',
    type: 'bar',
  },
]

// Tab "Tổng quan" của trang Quản trị: số liệu gộp toàn hệ thống (không có dữ liệu của riêng ai).
export default function AdminOverview() {
  const { t } = useTranslation()
  const [days, setDays] = useState(30)
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const requestSeq = useRef(0) // bỏ qua kết quả của lần gọi cũ về muộn khi đổi khoảng ngày nhanh

  const fetchOverview = useCallback((range) => {
    const seq = ++requestSeq.current
    adminApi.getOverview(range).then(({ data, error: err }) => {
      if (seq !== requestSeq.current) return
      setLoading(false)
      if (err) {
        setError(err)
        return
      }
      setError(null)
      setOverview(data)
    })
  }, [])

  // Lần tải đầu (loading đã là true từ state khởi tạo).
  useEffect(() => {
    fetchOverview(30)
  }, [fetchOverview])

  function load(range) {
    setLoading(true)
    fetchOverview(range)
  }

  function changeRange(range) {
    if (range === days) return
    setDays(range)
    load(range)
  }

  if (error && !overview) {
    return (
      <EmptyState
        icon="⚠️"
        title={t('admin:overview.loadFailedTitle')}
        sub={apiErrorMessage(error)}
        actionLabel={t('common:actions.retry')}
        onAction={() => load(days)}
      />
    )
  }

  if (!overview) return <OverviewSkeleton />

  const { totals, new_users, active_users, reviews, daily, fsrs_data: fsrs } = overview
  const activeRate = totals.users > 0 ? Math.round((active_users.last_7_days / totals.users) * 100) : 0

  return (
    <div className="grid gap-4" aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5" role="group" aria-label={t('admin:overview.rangeLabel')}>
          {adminApi.OVERVIEW_RANGES.map((range) => (
            <Button
              key={range}
              size="sm"
              variant={range === days ? 'default' : 'outline'}
              aria-pressed={range === days}
              onClick={() => changeRange(range)}
            >
              {t('admin:overview.rangeDays', { count: range })}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{t('admin:overview.updatedAt', { time: formatTime(overview.generated_at) })}</span>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t('admin:overview.refresh')}
            loading={loading}
            onClick={() => load(days)}
          >
            {!loading && <RefreshCw aria-hidden="true" />}
          </Button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive-foreground">
          {t('admin:overview.refreshFailed', { message: apiErrorMessage(error) })}
        </p>
      )}

      <div className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4', MOTION.stagger)}>
        <StatCard
          Icon={Users}
          label={t('admin:overview.stats.accounts')}
          value={totals.users}
          hint={t('admin:overview.stats.newUsersHint', {
            count: Number(new_users.last_7_days) || 0,
            n: formatNumber(new_users.last_7_days),
          })}
        />
        <StatCard
          Icon={Activity}
          label={t('admin:overview.stats.studiedToday')}
          value={active_users.today}
          hint={t('admin:overview.stats.activeHint', {
            count: Number(active_users.last_7_days) || 0,
            n: formatNumber(active_users.last_7_days),
          })}
        />
        <StatCard
          Icon={Repeat}
          label={t('admin:overview.stats.reviewsToday')}
          value={reviews.today}
          hint={t('admin:overview.stats.reviewsHint', {
            count: Number(reviews.last_7_days) || 0,
            n: formatNumber(reviews.last_7_days),
          })}
        />
        <StatCard
          Icon={BookOpen}
          label={t('admin:overview.stats.words')}
          value={totals.words}
          hint={`${t('admin:overview.stats.deckCount', { count: Number(totals.decks) || 0, n: formatNumber(totals.decks) })} · ${t('admin:overview.stats.phraseCount', { count: Number(totals.phrases) || 0, n: formatNumber(totals.phrases) })}`}
        />
      </div>

      {/* Máy tính: biểu đồ và thẻ Hệ thống chia 2 cột để xem cả dashboard không phải cuộn dài. */}
      <div className="grid items-start gap-4 @4xl/main:grid-cols-2">
        {CHARTS.map((chart) => (
          <DailyChart key={chart.key} chart={chart} daily={daily} />
        ))}

        <Card>
          <CardHeader>
            <CardTitle as="h2">{t('admin:overview.system.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
              <Fact
                label={t('admin:overview.system.active7')}
                value={t('admin:overview.system.activeRate', { percent: activeRate })}
              />
              <Fact
                label={t('admin:overview.system.active30')}
                value={t('admin:overview.system.learners', {
                  count: Number(active_users.last_30_days) || 0,
                  n: formatNumber(active_users.last_30_days),
                })}
              />
              <Fact label={t('admin:overview.system.registered30')} value={formatNumber(new_users.last_30_days)} />
              <Fact label={t('admin:overview.system.groups')} value={formatNumber(totals.groups)} />
              <Fact label={t('admin:overview.system.admins')} value={formatNumber(totals.admins)} />
              <Fact label={t('admin:overview.system.lockedAccounts')} value={formatNumber(totals.disabled_users)} />
            </dl>
          </CardContent>
        </Card>

        {/* Dữ liệu cho lịch ôn thông minh — số gộp, không lộ ai là ai. BE bản cũ không có thì ẩn. */}
        {fsrs && (
          <Card>
            <CardHeader>
              <CardTitle as="h2">{t('smart:admin.title')}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
                <Fact label={t('smart:admin.studyReviews')} value={formatNumber(fsrs.study_reviews)} />
                <Fact label={t('smart:admin.learners')} value={formatNumber(fsrs.learners)} />
                <Fact label={t('smart:admin.users400')} value={formatNumber(fsrs.users_400)} />
                <Fact label={t('smart:admin.users1000')} value={formatNumber(fsrs.users_1000)} />
                <Fact label={t('smart:admin.optedOut')} value={formatNumber(fsrs.opted_out)} />
              </dl>
              <p className="text-[13px] text-muted-foreground">{t('smart:admin.hint')}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

function StatCard({ Icon, label, value, hint }) {
  useTranslation() // vẽ lại khi đổi ngôn ngữ — số định dạng theo locale đang chọn
  const shown = useCountUp(value)
  return (
    <Card className="gap-1.5 p-4">
      <div className="flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
        <span>{label}</span>
        <Icon className="size-4 shrink-0" aria-hidden="true" />
      </div>
      <div className="font-serif text-[28px] leading-none font-semibold tabular-nums" data-slot="stat-value">
        {formatNumber(shown)}
      </div>
      <div className="text-xs text-muted-foreground">{hint}</div>
    </Card>
  )
}

function Fact({ label, value }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function DailyChart({ chart, daily }) {
  const { t } = useTranslation()
  const config = { [chart.key]: { label: t(`${chart.i18nBase}.label`), color: chart.color } }
  const total = daily.reduce((sum, d) => sum + d[chart.key], 0)
  const peak = daily.reduce((best, d) => (d[chart.key] > best[chart.key] ? d : best), daily[0])
  const color = `var(--color-${chart.key})`
  const axes = (
    <>
      <CartesianGrid vertical={false} />
      <XAxis
        dataKey="date"
        tickLine={false}
        axisLine={false}
        tickMargin={8}
        minTickGap={24}
        tickFormatter={shortDate}
      />
      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} tickFormatter={compact} />
      <ChartTooltip content={<ChartTooltipContent labelFormatter={shortDate} />} />
    </>
  )
  // Biểu đồ là hình vẽ: trình đọc màn hình nhận 1 câu tóm tắt thay cho từng cột.
  const summary =
    total === 0
      ? t(`${chart.i18nBase}.summaryEmpty`, { count: daily.length })
      : t(`${chart.i18nBase}.summary`, {
          count: daily.length,
          total: formatNumber(total),
          peak: formatNumber(peak[chart.key]),
          date: shortDate(peak.date),
        })

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t(`${chart.i18nBase}.title`)}</CardTitle>
        <CardDescription>{t(`${chart.i18nBase}.description`)}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="sr-only">{summary}</p>
        {total === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{t('admin:overview.noData')}</p>
        ) : (
          <ChartContainer config={config} className="aspect-auto h-[200px] w-full sm:h-[240px]" aria-hidden="true">
            {chart.type === 'area' ? (
              <AreaChart data={daily} margin={{ left: 0, right: 8, top: 8 }}>
                {axes}
                <Area
                  dataKey={chart.key}
                  type="monotone"
                  stroke={color}
                  fill={color}
                  fillOpacity={0.25}
                  strokeWidth={2}
                />
              </AreaChart>
            ) : (
              <BarChart data={daily} margin={{ left: 0, right: 8, top: 8 }}>
                {axes}
                <Bar dataKey={chart.key} fill={color} radius={[3, 3, 0, 0]} />
              </BarChart>
            )}
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

function OverviewSkeleton() {
  const { t } = useTranslation()
  return (
    <div className="grid gap-4" role="status" aria-label={t('admin:overview.loading')}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {['a', 'b', 'c', 'd'].map((k) => (
          <Skeleton key={k} className="h-[98px] rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-[300px] rounded-xl" />
      <Skeleton className="h-[300px] rounded-xl" />
    </div>
  )
}

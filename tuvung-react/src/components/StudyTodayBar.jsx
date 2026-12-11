import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'
import { MOTION } from '../lib/motion'

// Hàng trạng thái gọn ở đầu tab Học: thanh mục tiêu hôm nay + chuỗi ngày học. Component thuần
// hiển thị — mọi số liệu do StudyPanel tính và truyền vào. (Nút Bộ lọc/Cài đặt nằm ở góc phải tiêu
// đề trang, xem Header trong StudyPanel.)
export default function StudyTodayBar({ reviewsToday, dailyGoal, streak }) {
  const { t } = useTranslation()
  const goalReached = reviewsToday >= dailyGoal
  // Vòng sáng chỉ khi VỪA đạt mục tiêu nhờ một lượt ôn mới (số lượt tăng và vượt qua mốc) — không
  // phát khi mở tab lúc đã đạt sẵn, hay khi mục tiêu đổi (cài đặt nạp về muộn / người dùng hạ mục tiêu).
  const [seen, setSeen] = useState({ reviewsToday, justReached: false })
  if (seen.reviewsToday !== reviewsToday) {
    setSeen({
      reviewsToday,
      justReached: reviewsToday > seen.reviewsToday && seen.reviewsToday < dailyGoal && goalReached,
    })
  }
  const justReached = seen.justReached && goalReached
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2.5">
      <div className="min-w-0 flex-1">
        <span
          className={cn(
            'mb-1.5 block text-[13px] text-muted-foreground',
            goalReached && 'font-semibold text-success-text',
          )}
        >
          {t(goalReached ? 'study:today.progressReached' : 'study:today.progress', {
            done: reviewsToday,
            goal: dailyGoal,
          })}
        </span>
        {/* `value` của Progress là % để vẽ thanh; các aria-* ghi đè bên dưới mới là số lượt thật
            (trình đọc màn hình đọc "3 trên 20 lượt ôn" thay vì "15%"). */}
        <div className={cn('rounded-full', justReached && MOTION.glow)}>
          <Progress
            // overflow của Progress cắt mất box-shadow → vòng sáng đặt ở lớp bọc bên ngoài.
            className="h-1.5 bg-border"
            indicatorClassName={cn('motion-reduce:transition-none', goalReached && 'bg-success-text')}
            value={Math.min(100, (reviewsToday / dailyGoal) * 100)}
            aria-label={t('study:today.goalLabel')}
            aria-valuenow={Math.min(reviewsToday, dailyGoal)}
            aria-valuemin={0}
            aria-valuemax={dailyGoal}
            aria-valuetext={t('study:today.goalValueText', { done: reviewsToday, goal: dailyGoal })}
          />
        </div>
      </div>
      {streak > 0 && (
        <span className="text-[13px] font-semibold whitespace-nowrap" title={t('study:today.streakHint')}>
          {t('study:today.streak', { count: streak })}
        </span>
      )}
    </div>
  )
}

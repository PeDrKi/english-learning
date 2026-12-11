import { useMemo } from 'react'
import { useData } from '../contexts/useData'
import { useSettings } from '../contexts/useSettings'
import { countDueToday, STUDY_DEFAULTS } from '../lib/studyQueue'

// Số thẻ còn phải học hôm nay — đúng bằng số tab Học sẽ đưa ra (xem countDueToday).
export function useDueToday() {
  const { words, reviewLog } = useData()
  const settings = useSettings()?.settings
  const newCardsPerDay = settings?.newCardsPerDay ?? STUDY_DEFAULTS.newCardsPerDay
  const reviewsPerDay = settings?.reviewsPerDay ?? STUDY_DEFAULTS.reviewsPerDay
  return useMemo(
    () => countDueToday({ words, reviewLog, newCardsPerDay, reviewsPerDay }),
    [words, reviewLog, newCardsPerDay, reviewsPerDay],
  )
}

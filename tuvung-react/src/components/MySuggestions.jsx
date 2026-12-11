import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import * as communityApi from '../api/communityApi'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'

const STATUS_BADGE = { pending: 'secondary', accepted: 'success', rejected: 'destructive', stale: 'outline' }

// "Đề xuất của tôi" ở trang Khám phá: kết quả duyệt (kèm ghi chú của chủ chủ đề), rút lại đề xuất
// đang chờ. Thu gọn mặc định; không có đề xuất nào thì không hiện.
export default function MySuggestions() {
  const { t } = useTranslation()
  const toast = useToast()
  const [items, setItems] = useState([])

  const apply = useCallback(({ data, error }) => !error && setItems(data), [])
  useEffect(() => {
    let alive = true
    communityApi.listMySuggestions().then((res) => alive && apply(res))
    return () => {
      alive = false
    }
  }, [apply])

  async function withdraw(s) {
    const { error } = await communityApi.withdrawSuggestion(s.id)
    if (error) toast(t('community:mySuggestions.withdrawFailed', { message: apiErrorMessage(error) }), 'error')
    else setItems((prev) => prev.filter((x) => x.id !== s.id))
  }

  if (items.length === 0) return null
  const reviewed = items.filter((s) => s.status !== 'pending').length
  return (
    <details className="group mb-4 rounded-lg border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center px-3.5 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
        {t('community:mySuggestions.title', { count: items.length })}
        {reviewed > 0 && (
          <span className="ml-1.5 font-normal text-muted-foreground">
            · {t('community:mySuggestions.reviewed', { count: reviewed })}
          </span>
        )}
      </summary>
      <ul className="grid gap-2 px-3.5 pb-3.5">
        {items.map((s) => (
          <li key={s.id} className="grid gap-1 rounded-lg border bg-secondary/40 px-3 py-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={STATUS_BADGE[s.status]}>{t(`community:mySuggestions.status.${s.status}`)}</Badge>
              <span className="min-w-0 break-words">
                {t(`community:review.kind.${s.kind}`)}{' '}
                <span lang="en" className="font-semibold">
                  {s.proposed?.word ?? s.base?.word ?? ''}
                </span>{' '}
                · {s.deck_name}
              </span>
              {s.status === 'pending' && (
                <Button size="sm" variant="ghost" className="ml-auto" onClick={() => withdraw(s)}>
                  {t('community:mySuggestions.withdraw')}
                </Button>
              )}
            </div>
            {s.review_note && (
              <p className="text-[13px] break-words text-muted-foreground">
                {t('community:mySuggestions.ownerNote', { note: s.review_note })}
              </p>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import * as communityApi from '../api/communityApi'
import { refreshUnread, setUnread, useCommunityUnread } from '../hooks/useCommunityUnread'
import { formatPublicName } from '../lib/publicName'

// "Thông báo" ở đầu trang Khám phá: nhận xét / đề xuất mới ở chủ đề của mình, kết quả duyệt đề xuất
// của mình. Mở ra là coi như đã đọc (nhãn số ở thanh điều hướng tắt). Bấm 1 thông báo → mở chủ đề.
// onOpenReading(type, id, page?): mở bài đọc cộng đồng (nhận xét / đề xuất ở bài đọc; page = trang trong bộ).
export default function CommunityNotifications({ onOpenDeck, onOpenReading }) {
  const { t, i18n } = useTranslation()
  const unread = useCommunityUnread()
  const [items, setItems] = useState([])

  useEffect(() => {
    let alive = true
    refreshUnread().then((data) => alive && data && setItems(data.items))
    return () => {
      alive = false
    }
  }, [])

  async function onToggle(e) {
    if (!e.currentTarget.open || unread === 0) return
    setUnread(0)
    await communityApi.markNotificationsRead()
  }

  const text = (n) => {
    const actor = formatPublicName(t, n.actor_name, n.actor_tag)
    const deck = n.payload?.deck_name ?? ''
    if (n.type === 'suggestion_result') return t(`community:notifications.result.${n.payload?.status}`, { deck })
    if (n.type === 'reading_comment' || n.type === 'reading_suggestion')
      return t(`community:notifications.${n.type}`, { actor, title: n.payload?.title ?? '' })
    if (n.type === 'reading_suggestion_result')
      return t(`community:notifications.readingResult.${n.payload?.status}`, { title: n.payload?.title ?? '' })
    return t(`community:notifications.${n.type}`, { actor, deck })
  }
  const time = (iso) =>
    new Date(iso).toLocaleString(i18n.language === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' })

  if (items.length === 0) return null
  return (
    <details className="mb-4 rounded-lg border" onToggle={onToggle}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center px-3.5 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
        {t('community:notifications.title')}
        {unread > 0 && (
          <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-[12px] text-primary-foreground">
            {t('community:notifications.unread', { count: unread })}
          </span>
        )}
      </summary>
      <ul className="grid gap-1.5 px-3.5 pb-3.5">
        {items.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              className={cn(
                'w-full rounded-lg border px-3 py-2 text-left text-sm hover:bg-secondary',
                !n.read_at && 'border-primary/40 bg-primary/5',
              )}
              onClick={() =>
                n.type.startsWith('reading_')
                  ? onOpenReading?.(
                      n.payload?.collection_id ? 'collection' : 'reading',
                      n.payload?.collection_id ?? n.payload?.reading_id,
                      n.payload?.collection_id ? (n.payload?.reading_id ?? undefined) : undefined,
                    )
                  : onOpenDeck(n.deck_id)
              }
            >
              <span className="block break-words">{text(n)}</span>
              <span className="text-[12px] text-muted-foreground">{time(n.created_at)}</span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}

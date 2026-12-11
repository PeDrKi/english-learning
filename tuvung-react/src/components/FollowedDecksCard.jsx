import { cn } from '@/lib/utils'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import * as communityApi from '../api/communityApi'
import { useConfirm } from '../contexts/useConfirm'
import { useData } from '../contexts/useData'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { formatPublisher } from '../lib/publicName'
import { HOVER_ROW, MOTION } from '../lib/motion'

// Thẻ "Đã lưu từ cộng đồng" ở trang Chủ đề: chủ đề của người khác mình đang học thẳng (chỉ đọc).
// "Sao chép" tạo bản riêng (sửa được, nhưng không nhận chỉnh sửa về sau của người chia sẻ);
// "Bỏ lưu" thì mất cả lịch ôn của các từ đó.
export default function FollowedDecksCard({ decks, wordCount }) {
  const { t } = useTranslation()
  const { refreshAll } = useData()
  const toast = useToast()
  const confirmDialog = useConfirm()
  const [busyId, setBusyId] = useState(null)

  async function act(deck, call, successKey) {
    setBusyId(deck.id)
    try {
      const { data, error } = await call()
      if (error) toast(t('community:actionFailed', { message: apiErrorMessage(error) }), 'error')
      else {
        toast(t(successKey, { name: deck.name, count: data?.words_copied ?? 0 }), 'success')
        await refreshAll()
      }
    } finally {
      setBusyId(null)
    }
  }

  async function unfollow(deck) {
    const ok = await confirmDialog(
      t('community:unfollowConfirm.title', { name: deck.name }),
      t('community:unfollowConfirm.text'),
      {
        okLabel: t('community:unfollow'),
        danger: true,
      },
    )
    if (ok) act(deck, () => communityApi.unfollowDeck(deck.id), 'community:toast.unfollowed')
  }

  if (decks.length === 0) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t('community:library.title')}</CardTitle>
        <CardDescription>{t('community:library.description')}</CardDescription>
      </CardHeader>
      <ul className={cn('grid gap-2', MOTION.stagger)}>
        {decks.map((d) => (
          <li
            key={d.id}
            className={cn('flex flex-wrap items-center gap-3 rounded-lg border bg-secondary/50 p-3', HOVER_ROW)}
          >
            <span className="size-3 shrink-0 rounded-full" style={{ background: d.color }} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 font-semibold">
                <span className="min-w-0 break-words">{d.name}</span>
                {!d.is_public && (
                  <Badge variant="outline" className="text-muted-foreground">
                    {t('community:library.noLongerPublic')}
                  </Badge>
                )}
              </div>
              <div className="text-[13px] text-muted-foreground">
                {formatPublisher(t, d)} · {t('decks:row.wordCount', { count: wordCount(d.id) })}
              </div>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <Button
                size="sm"
                variant="outline"
                loading={busyId === d.id}
                onClick={() => act(d, () => communityApi.copyDeck(d.id), 'community:toast.copied')}
              >
                {t('community:copy')}
              </Button>
              <Button size="sm" variant="ghost-destructive" disabled={busyId === d.id} onClick={() => unfollow(d)}>
                {t('community:unfollow')}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

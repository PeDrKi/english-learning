import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import * as readingCommunityApi from '../api/readingCommunityApi'
import { useConfirm } from '../contexts/useConfirm'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { LIMITS } from '../lib/limits'
import { formatPublicName } from '../lib/publicName'
import { readingDiffRows } from '../lib/readingSuggestions'

const KIND_BADGE = { add_note: 'success', edit_note: 'secondary', translation: 'secondary', typo: 'secondary' }

/**
 * "Đề xuất chờ duyệt" của MỘT bài đọc mình chia sẻ: bản hiện tại / bản đề xuất đặt cạnh nhau, lý do,
 * cảnh báo xung đột. Đồng ý / Từ chối kèm ghi chú tuỳ chọn. `onChanged()` sau mỗi lần duyệt để nơi dùng
 * tải lại bài (ghi chú / bản dịch / nguyên văn vừa đổi).
 */
export default function ReadingReviewQueue({ readingId, onChanged }) {
  const { t } = useTranslation()
  const toast = useToast()
  const confirmDialog = useConfirm()
  const [items, setItems] = useState(null)
  const [notes, setNotes] = useState({})
  const [busyId, setBusyId] = useState(null)

  const apply = useCallback(({ data, error }) => setItems(error ? [] : data), [])
  useEffect(() => {
    let alive = true
    readingCommunityApi.listSuggestions(readingId).then((res) => alive && apply(res))
    return () => {
      alive = false
    }
  }, [readingId, apply])

  async function decide(s, action) {
    setBusyId(s.id)
    try {
      const note = (notes[s.id] ?? '').trim()
      let res =
        action === 'accept'
          ? await readingCommunityApi.acceptSuggestion(s.id, { note })
          : await readingCommunityApi.rejectSuggestion(s.id, note)
      if (res.error?.code === 'suggestion_conflict') {
        const ok = await confirmDialog(
          t('community:readingReview.conflictTitle'),
          t('community:readingReview.conflictText'),
          { okLabel: t('community:review.applyAnyway') },
        )
        if (!ok) return
        res = await readingCommunityApi.acceptSuggestion(s.id, { note, force: true })
      }
      if (res.error) toast(t('community:review.failed', { message: apiErrorMessage(res.error) }), 'error')
      else toast(t(action === 'accept' ? 'community:review.accepted' : 'community:review.rejected'), 'success')
      apply(await readingCommunityApi.listSuggestions(readingId))
      onChanged?.()
    } finally {
      setBusyId(null)
    }
  }

  if (items === null || items.length === 0) return null

  return (
    <section className="mb-4 grid gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3.5">
      <h2 className="text-base font-semibold">{t('community:readingReview.title', { count: items.length })}</h2>
      <ul className="grid gap-3">
        {items.map((s) => (
          <li key={s.id} className="grid gap-2.5 rounded-lg border bg-background p-3">
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <Badge variant={KIND_BADGE[s.kind]}>
                {t(`community:readingReview.kind.${s.kind}`, { n: (s.paragraph ?? 0) + 1 })}
              </Badge>
              {s.kind === 'edit_note' && (
                <span lang="en" className="font-semibold">
                  {(s.current ?? s.base)?.text}
                </span>
              )}
              <span className="text-muted-foreground">
                {t('community:review.from', { name: formatPublicName(t, s.author_name, s.author_tag) })}
              </span>
              {s.conflict && <Badge variant="warning">{t('community:readingReview.conflictBadge')}</Badge>}
            </div>
            <table className="w-full table-fixed text-sm">
              <thead>
                <tr className="text-left text-[12px] text-muted-foreground">
                  <th className="w-24 pb-1 font-medium">{t('community:review.field')}</th>
                  <th className="pb-1 font-medium">{t('community:review.before')}</th>
                  <th className="pb-1 font-medium">{t('community:review.after')}</th>
                </tr>
              </thead>
              <tbody>
                {readingDiffRows(s).map((r) => (
                  <tr key={r.field} className="align-top">
                    <td className="py-1 pr-2 text-[12px] text-muted-foreground">
                      {t(`community:readingSuggest.fields.${r.field}`)}
                    </td>
                    <td className="py-1 pr-2 break-words whitespace-pre-wrap text-destructive line-through decoration-1">
                      {r.field === 'type' && r.before ? t(`reading:types.${r.before}`) : r.before}
                    </td>
                    <td className="py-1 break-words whitespace-pre-wrap text-success-text">
                      {r.field === 'type' ? t(`reading:types.${r.after}`) : r.after}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {s.reason && <p className="text-[13px] break-words">💬 {s.reason}</p>}
            <Textarea
              rows={1}
              maxLength={LIMITS.comment}
              aria-label={t('community:review.noteLabel')}
              placeholder={t('community:review.notePlaceholder')}
              value={notes[s.id] ?? ''}
              onChange={(e) => setNotes((prev) => ({ ...prev, [s.id]: e.target.value }))}
            />
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="outline" disabled={busyId === s.id} onClick={() => decide(s, 'reject')}>
                {t('community:review.reject')}
              </Button>
              <Button size="sm" loading={busyId === s.id} onClick={() => decide(s, 'accept')}>
                {t('community:review.accept')}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

const STATUS_BADGE = { pending: 'secondary', accepted: 'success', rejected: 'destructive', stale: 'outline' }

/** "Đề xuất của tôi" cho bài đọc (tab Bài đọc ở Khám phá). Không có đề xuất nào thì không hiện. */
export function MyReadingSuggestions({ onOpen }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [items, setItems] = useState([])

  useEffect(() => {
    let alive = true
    readingCommunityApi.listMySuggestions().then(({ data, error }) => alive && !error && setItems(data))
    return () => {
      alive = false
    }
  }, [])

  async function withdraw(s) {
    const { error } = await readingCommunityApi.withdrawSuggestion(s.id)
    if (error) toast(t('community:mySuggestions.withdrawFailed', { message: apiErrorMessage(error) }), 'error')
    else setItems((prev) => prev.filter((x) => x.id !== s.id))
  }

  if (items.length === 0) return null
  const reviewed = items.filter((s) => s.status !== 'pending').length
  return (
    <details className="mb-4 rounded-lg border">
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
              <button
                type="button"
                className="min-w-0 text-left break-words hover:underline"
                onClick={() => onOpen?.(s)}
              >
                {t(`community:readingReview.kind.${s.kind}`, { n: (s.paragraph ?? 0) + 1 })}{' '}
                <span lang="en" className="font-semibold">
                  {s.proposed?.text && s.kind !== 'translation' ? s.proposed.text : (s.proposed?.find ?? '')}
                </span>{' '}
                · {s.reading_title}
              </button>
              {s.status === 'pending' && (
                <Button size="sm" variant="ghost" className="ml-auto" onClick={() => withdraw(s)}>
                  {t('community:mySuggestions.withdraw')}
                </Button>
              )}
            </div>
            {s.review_note && (
              <p className="text-[13px] break-words text-muted-foreground">
                {t('community:readingReview.ownerNote', { note: s.review_note })}
              </p>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import * as communityApi from '../api/communityApi'
import { useConfirm } from '../contexts/useConfirm'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { LIMITS } from '../lib/limits'
import { formatPublicName } from '../lib/publicName'
import { diffRows } from '../lib/suggestions'
import ReportDialog from './ReportDialog'

// Hàng "Chờ duyệt" của 1 chủ đề mình chia sẻ: mỗi đề xuất hiện bản hiện tại / bản đề xuất đặt cạnh
// nhau, lý do, cảnh báo xung đột (từ đã bị sửa sau khi người ta đề xuất). Đồng ý / Từ chối kèm ghi
// chú tuỳ chọn. `onChanged()` sau mỗi lần duyệt để nơi dùng tải lại từ và số đếm.
export default function ReviewQueue({ deckId, onChanged }) {
  const { t } = useTranslation()
  const toast = useToast()
  const confirmDialog = useConfirm()
  const [items, setItems] = useState(null)
  const [notes, setNotes] = useState({})
  const [busyId, setBusyId] = useState(null)
  const [reporting, setReporting] = useState(null)

  const apply = useCallback(({ data, error }) => setItems(error ? [] : data), [])
  useEffect(() => {
    let alive = true
    communityApi.listDeckSuggestions(deckId).then((res) => alive && apply(res))
    return () => {
      alive = false
    }
  }, [deckId, apply])

  async function decide(s, action) {
    setBusyId(s.id)
    try {
      const note = (notes[s.id] ?? '').trim()
      let res =
        action === 'accept'
          ? await communityApi.acceptSuggestion(s.id, { note })
          : await communityApi.rejectSuggestion(s.id, note)
      // Xung đột: từ đã đổi kể từ lúc đề xuất — hỏi lại trước khi ghi đè.
      if (res.error?.code === 'suggestion_conflict') {
        const ok = await confirmDialog(t('community:review.conflictTitle'), t('community:review.conflictText'), {
          okLabel: t('community:review.applyAnyway'),
        })
        if (!ok) return
        res = await communityApi.acceptSuggestion(s.id, { note, force: true })
      }
      if (res.error) {
        toast(t('community:review.failed', { message: apiErrorMessage(res.error) }), 'error')
      } else {
        toast(t(action === 'accept' ? 'community:review.accepted' : 'community:review.rejected'), 'success')
      }
      // Dù thành công hay đề xuất đã hết hạn (stale/closed), tải lại để hàng chờ đúng với máy chủ.
      apply(await communityApi.listDeckSuggestions(deckId))
      onChanged?.()
    } finally {
      setBusyId(null)
    }
  }

  if (items === null) return <p className="text-[13px] text-muted-foreground">{t('community:review.loading')}</p>
  if (items.length === 0) return <p className="text-[13px] text-muted-foreground">{t('community:review.empty')}</p>

  return (
    <>
      <ul className="grid gap-3">
        {items.map((s) => (
          <li key={s.id} className="grid gap-2.5 rounded-lg border bg-secondary/40 p-3">
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <Badge variant={s.kind === 'delete' ? 'destructive' : s.kind === 'add' ? 'success' : 'secondary'}>
                {t(`community:review.kind.${s.kind}`)}
              </Badge>
              <span className="text-muted-foreground">
                {t('community:review.from', { name: formatPublicName(t, s.author_name, s.author_tag) })}
              </span>
              {s.conflict && <Badge variant="warning">{t('community:review.conflictBadge')}</Badge>}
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
                {diffRows(s).map((r) => (
                  <tr key={r.field} className="align-top">
                    <td className="py-1 pr-2 text-[12px] text-muted-foreground">
                      {t(`community:suggest.fields.${r.field}`)}
                    </td>
                    <td className="py-1 pr-2 break-words text-destructive line-through decoration-1">{r.before}</td>
                    <td className="py-1 break-words text-success-text">{r.after}</td>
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
              <Button
                size="sm"
                variant="ghost"
                className="mr-auto text-muted-foreground"
                onClick={() => setReporting(s.id)}
              >
                {t('community:report.button')}
              </Button>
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
      {reporting && <ReportDialog targetType="suggestion" targetId={reporting} onClose={() => setReporting(null)} />}
    </>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Flag, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import * as communityApi from '../api/communityApi'
import { useConfirm } from '../contexts/useConfirm'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { LIMITS } from '../lib/limits'
import { formatPublicName } from '../lib/publicName'
import ReportDialog from './ReportDialog'

// Luồng nhận xét của 1 chủ đề cộng đồng (wordId bỏ trống) hoặc của 1 từ trong đó. Tự tải và tự
// gửi qua api/communityApi. `onCountChange(n)`: báo số nhận xét cho nơi hiện nút "💬 N".
// `source` (không bắt buộc): luồng nhận xét khác — VD bài đọc cộng đồng —
// { key, list(), add(body), remove(id), reportType, label }.
export default function CommentsThread({ deckId, wordId, onCountChange, source }) {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const confirmDialog = useConfirm()
  const [comments, setComments] = useState(null) // null = đang tải
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [reporting, setReporting] = useState(null) // id nhận xét đang báo cáo

  // Nơi dùng thường truyền một hàm mới mỗi lần vẽ — giữ trong ref để việc tải nhận xét không chạy lại.
  const countRef = useRef(onCountChange)
  useEffect(() => {
    countRef.current = onCountChange
  }, [onCountChange])
  const apply = useCallback((list) => {
    setComments(list)
    countRef.current?.(list.length)
  }, [])

  // Nguồn mặc định: nhận xét chủ đề / từ. `source.key` đổi = luồng khác → tải lại.
  const sourceRef = useRef(source)
  useEffect(() => {
    sourceRef.current = source
  }, [source])
  const addFn = (body) =>
    sourceRef.current ? sourceRef.current.add(body) : communityApi.addComment(deckId, body, wordId)
  const removeFn = (id) => (sourceRef.current ? sourceRef.current.remove(id) : communityApi.deleteComment(id))
  const sourceKey = source?.key

  useEffect(() => {
    let alive = true
    ;(sourceRef.current ? sourceRef.current.list() : communityApi.listComments(deckId, wordId)).then(
      ({ data, error }) => {
        if (alive) apply(error ? [] : data)
      },
    )
    return () => {
      alive = false
    }
  }, [deckId, wordId, sourceKey, apply])

  async function send(e) {
    e.preventDefault()
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    try {
      const { data, error } = await addFn(body)
      if (error) {
        toast(t('community:comments.sendFailed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      setDraft('')
      apply([...comments, data])
    } finally {
      setSending(false)
    }
  }

  async function remove(c) {
    const ok = await confirmDialog(t('community:comments.confirmDelete'), c.body, {
      okLabel: t('common:actions.delete'),
      danger: true,
    })
    if (!ok) return
    const { error } = await removeFn(c.id)
    if (error) toast(t('community:comments.deleteFailed', { message: apiErrorMessage(error) }), 'error')
    else apply(comments.filter((x) => x.id !== c.id))
  }

  const formatTime = (iso) =>
    new Date(iso).toLocaleString(i18n.language === 'vi' ? 'vi-VN' : 'en-GB', {
      dateStyle: 'short',
      timeStyle: 'short',
    })

  return (
    <div className="grid gap-2.5">
      {comments === null ? (
        <p className="text-[13px] text-muted-foreground">{t('community:comments.loading')}</p>
      ) : comments.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">{t('community:comments.empty')}</p>
      ) : (
        <ul className="grid gap-2">
          {comments.map((c) => (
            <li key={c.id} className="flex items-start gap-2 rounded-lg border bg-secondary/40 px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="text-[12px] text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {c.mine ? t('community:comments.you') : formatPublicName(t, c.author_name, c.author_tag)}
                  </span>{' '}
                  · {formatTime(c.created_at)}
                </div>
                <p className="text-sm break-words whitespace-pre-line">{c.body}</p>
              </div>
              {!c.mine && (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="text-muted-foreground"
                  title={t('community:report.button')}
                  aria-label={t('community:report.commentLabel')}
                  onClick={() => setReporting(c.id)}
                >
                  <Flag aria-hidden="true" />
                </Button>
              )}
              {c.can_delete && (
                <Button
                  size="icon-sm"
                  variant="ghost-destructive"
                  title={t('common:actions.delete')}
                  aria-label={t('community:comments.deleteLabel')}
                  onClick={() => remove(c)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form className="grid gap-2" onSubmit={send}>
        <Textarea
          rows={2}
          maxLength={LIMITS.comment}
          aria-label={source?.label ?? (wordId ? t('community:comments.wordLabel') : t('community:comments.deckLabel'))}
          placeholder={t('community:comments.placeholder')}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button type="submit" size="sm" className="justify-self-end" loading={sending} disabled={!draft.trim()}>
          {t('community:comments.send')}
        </Button>
      </form>
      {reporting && (
        <ReportDialog
          targetType={source?.reportType ?? 'comment'}
          targetId={reporting}
          onClose={() => setReporting(null)}
        />
      )}
    </div>
  )
}

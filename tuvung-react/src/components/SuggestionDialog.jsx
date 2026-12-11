import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import * as communityApi from '../api/communityApi'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { LIMITS } from '../lib/limits'
import { SUGGESTION_FIELDS, buildProposed } from '../lib/suggestions'

const MAX = {
  word: LIMITS.word,
  meaning: LIMITS.meaning,
  meaning_en: LIMITS.meaningEn,
  example: LIMITS.example,
  ipa: LIMITS.ipa,
}
const MULTILINE = new Set(['meaning', 'meaning_en', 'example'])

// Gửi đề xuất cho chủ đề cộng đồng của người khác: kind = 'edit' (sửa `word`), 'add' (thêm từ mới)
// hoặc 'delete' (xoá `word`, bắt buộc lý do). Chủ chủ đề sẽ duyệt.
export default function SuggestionDialog({ deckId, kind, word, onClose, onSent }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [form, setForm] = useState(() =>
    Object.fromEntries(SUGGESTION_FIELDS.map((f) => [f, kind === 'add' ? '' : (word?.[f] ?? '')])),
  )
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)

  const proposed = kind === 'delete' ? null : buildProposed(form, kind === 'edit' ? word : null)
  const ready =
    kind === 'delete'
      ? reason.trim() !== ''
      : kind === 'add'
        ? Boolean(proposed?.word && proposed?.meaning)
        : Boolean(proposed)

  async function submit(e) {
    e.preventDefault()
    if (!ready || sending) return
    setSending(true)
    try {
      const payload = { kind, reason: reason.trim() }
      if (kind !== 'add') payload.word_id = word.id
      if (kind !== 'delete') payload.proposed = proposed
      const { error } = await communityApi.createSuggestion(deckId, payload)
      if (error) {
        toast(t('community:suggest.failed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      toast(t('community:suggest.sent'), 'success')
      onSent?.()
      onClose()
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t(`community:suggest.title.${kind}`, { word: word?.word })}</DialogTitle>
          <DialogDescription>{t('community:suggest.intro')}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={submit}>
          {kind !== 'delete' &&
            SUGGESTION_FIELDS.map((f) => {
              const Control = MULTILINE.has(f) ? Textarea : Input
              return (
                <Field key={f}>
                  <Label htmlFor={`suggest-${f}`}>{t(`community:suggest.fields.${f}`)}</Label>
                  <Control
                    id={`suggest-${f}`}
                    lang={f === 'meaning' ? undefined : 'en'}
                    rows={MULTILINE.has(f) ? 2 : undefined}
                    maxLength={MAX[f]}
                    value={form[f]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [f]: e.target.value }))}
                  />
                </Field>
              )
            })}
          <Field>
            <Label htmlFor="suggest-reason">
              {kind === 'delete' ? t('community:suggest.reasonRequired') : t('community:suggest.reason')}
            </Label>
            <Textarea
              id="suggest-reason"
              rows={2}
              maxLength={LIMITS.comment}
              placeholder={t('community:suggest.reasonPlaceholder')}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          {kind === 'edit' && !proposed && (
            <p className="text-[13px] text-muted-foreground">{t('community:suggest.noChange')}</p>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit" loading={sending} disabled={!ready}>
              {t('community:suggest.send')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

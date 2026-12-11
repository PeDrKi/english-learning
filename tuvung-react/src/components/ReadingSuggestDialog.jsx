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
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import * as readingCommunityApi from '../api/readingCommunityApi'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { NOTE_TYPES } from '../lib/readingNotes'
import { NOTE_FIELDS } from '../lib/readingSuggestions'

const MAX = { text: 500, meaning: 1000, explanation: 2000, example: 2000 }

/**
 * Gửi đề xuất sửa cho bài đọc công khai của người khác (migration 034). Chủ bài sẽ duyệt.
 *   kind = 'add_note'    — thêm ghi chú mới
 *   kind = 'edit_note'   — sửa `note`
 *   kind = 'translation' — bản dịch cho đoạn `paragraph` (`paragraphText` = nguyên văn nếu được xem,
 *                          `currentTranslation` = bản dịch đang có nếu được xem)
 *   kind = 'typo'        — sửa chính tả trong nguyên văn đoạn `paragraph`
 * `collectionId`: đang xem qua bộ nào (thông báo cho chủ bài mở đúng trang).
 */
export default function ReadingSuggestDialog({
  kind,
  readingId,
  collectionId = null,
  note = null,
  paragraph = null,
  paragraphText = '',
  currentTranslation = '',
  onClose,
}) {
  const { t } = useTranslation()
  const toast = useToast()
  const [form, setForm] = useState(() =>
    Object.fromEntries(NOTE_FIELDS.map((f) => [f, note?.[f] ?? (f === 'type' ? 'word' : '')])),
  )
  const [translation, setTranslation] = useState(currentTranslation)
  const [find, setFind] = useState('')
  const [replace, setReplace] = useState('')
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)

  const setField = (f, v) => setForm((prev) => ({ ...prev, [f]: v }))

  // Nội dung gửi đi; null = chưa đủ / chưa đổi gì.
  function buildProposed() {
    if (kind === 'add_note') {
      if (!form.text.trim()) return null
      return Object.fromEntries(NOTE_FIELDS.map((f) => [f, form[f].trim()]))
    }
    if (kind === 'edit_note') {
      const changed = Object.fromEntries(
        NOTE_FIELDS.map((f) => [f, form[f].trim()]).filter(([f, v]) => v !== (note?.[f] ?? '').trim()),
      )
      if ('text' in changed && !changed.text) return null
      return Object.keys(changed).length ? changed : null
    }
    if (kind === 'translation') {
      const text = translation.trim()
      return text && text !== currentTranslation.trim() ? { text } : null
    }
    if (!find || find === replace) return null
    if (paragraphText && !paragraphText.includes(find)) return null
    return { find, replace }
  }
  const proposed = buildProposed()
  const findMissing = kind === 'typo' && find && paragraphText && !paragraphText.includes(find)

  async function submit(e) {
    e.preventDefault()
    if (!proposed || sending) return
    setSending(true)
    try {
      const body = { kind, proposed, reason: reason.trim() }
      if (collectionId) body.collection_id = collectionId
      if (kind === 'edit_note') body.note_id = note.id
      if (kind === 'translation' || kind === 'typo') body.paragraph = paragraph
      const { error } = await readingCommunityApi.createSuggestion(readingId, body)
      if (error) {
        toast(t('community:readingSuggest.failed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      toast(t('community:readingSuggest.sent'), 'success')
      onClose()
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {t(`community:readingSuggest.title.${kind}`, { text: note?.text ?? '', n: (paragraph ?? 0) + 1 })}
          </DialogTitle>
          <DialogDescription>{t('community:readingSuggest.intro')}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-3.5" onSubmit={submit}>
          {(kind === 'translation' || kind === 'typo') && paragraphText && (
            <blockquote className="max-h-40 overflow-y-auto rounded-md border-l-4 bg-muted/40 px-3 py-2 font-serif text-[15px] whitespace-pre-wrap break-words">
              {paragraphText}
            </blockquote>
          )}

          {(kind === 'add_note' || kind === 'edit_note') && (
            <>
              <Field>
                <Label htmlFor="rs-type">{t('community:readingSuggest.fields.type')}</Label>
                <NativeSelect id="rs-type" value={form.type} onChange={(e) => setField('type', e.target.value)}>
                  {NOTE_TYPES.map((type) => (
                    <NativeSelectOption key={type} value={type}>
                      {t(`reading:types.${type}`)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              {['text', 'meaning', 'explanation', 'example'].map((f) => (
                <Field key={f}>
                  <Label htmlFor={`rs-${f}`}>{t(`community:readingSuggest.fields.${f}`)}</Label>
                  {f === 'text' ? (
                    <Input
                      id={`rs-${f}`}
                      lang="en"
                      maxLength={MAX[f]}
                      value={form[f]}
                      onChange={(e) => setField(f, e.target.value)}
                    />
                  ) : (
                    <Textarea
                      id={`rs-${f}`}
                      rows={f === 'meaning' ? 1 : 2}
                      maxLength={MAX[f]}
                      value={form[f]}
                      onChange={(e) => setField(f, e.target.value)}
                    />
                  )}
                </Field>
              ))}
            </>
          )}

          {kind === 'translation' && (
            <Field>
              <Label htmlFor="rs-translation">{t('community:readingSuggest.fields.translation')}</Label>
              <Textarea
                id="rs-translation"
                rows={4}
                maxLength={10_000}
                value={translation}
                onChange={(e) => setTranslation(e.target.value)}
              />
            </Field>
          )}

          {kind === 'typo' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <Label htmlFor="rs-find">{t('community:readingSuggest.fields.find')}</Label>
                <Input
                  id="rs-find"
                  lang="en"
                  maxLength={500}
                  value={find}
                  onChange={(e) => setFind(e.target.value)}
                  aria-invalid={findMissing || undefined}
                />
              </Field>
              <Field>
                <Label htmlFor="rs-replace">{t('community:readingSuggest.fields.replace')}</Label>
                <Input
                  id="rs-replace"
                  lang="en"
                  maxLength={500}
                  value={replace}
                  onChange={(e) => setReplace(e.target.value)}
                />
              </Field>
              {findMissing && (
                <p className="text-[13px] text-destructive sm:col-span-2">
                  {t('community:readingSuggest.findMissing')}
                </p>
              )}
            </div>
          )}

          <Field>
            <Label htmlFor="rs-reason">{t('community:readingSuggest.reason')}</Label>
            <Textarea
              id="rs-reason"
              rows={2}
              maxLength={1000}
              placeholder={t('community:readingSuggest.reasonPlaceholder')}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          {kind === 'edit_note' && !proposed && (
            <p className="text-[13px] text-muted-foreground">{t('community:readingSuggest.noChange')}</p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('community:readingShare.cancel')}
            </Button>
            <Button type="submit" loading={sending} disabled={!proposed}>
              {t('community:readingSuggest.send')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

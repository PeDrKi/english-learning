import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'

const NEW_DECK = '__new__'
const NO_DECK = ''

/**
 * Tạo / sửa / xoá một bộ bài đọc. Tạo mới mặc định "Tạo chủ đề mới cùng tên" (máy chủ tạo ngay khi tạo
 * bộ); cũng chọn được một chủ đề có sẵn mà mình thêm từ được (`decks` đã lọc sẵn).
 *
 * onSubmit(payload) → true nếu đã lưu; onDelete({ deleteReadings }) → true nếu đã xoá.
 */
export default function ReadingCollectionDialog({ collection, decks, onSubmit, onDelete, onClose }) {
  const { t } = useTranslation()
  const isNew = !collection
  const [name, setName] = useState(collection?.name ?? '')
  const [description, setDescription] = useState(collection?.description ?? '')
  const [deckId, setDeckId] = useState(isNew ? NEW_DECK : (collection.deck_id ?? NO_DECK))
  const [deleteReadings, setDeleteReadings] = useState(false)
  const [busy, setBusy] = useState(false)
  const readingCount = collection?.reading_count ?? 0

  async function submit(e) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || busy) return
    const payload = { name: trimmed, description: description.trim() }
    if (isNew) {
      if (deckId !== NEW_DECK) payload.deck_id = deckId
    } else if ((collection.deck_id ?? NO_DECK) !== deckId) payload.deck_id = deckId || null
    setBusy(true)
    try {
      if (await onSubmit(payload)) onClose()
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (busy) return
    setBusy(true)
    try {
      if (await onDelete({ deleteReadings })) onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t(isNew ? 'reading:collections.dialog.titleNew' : 'reading:collections.dialog.titleEdit')}
          </DialogTitle>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={submit} noValidate>
          <Field>
            <Label htmlFor="collection-name">{t('reading:collections.dialog.name')}</Label>
            <Input
              id="collection-name"
              value={name}
              maxLength={100}
              placeholder={t('reading:collections.dialog.namePlaceholder')}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field>
            <Label htmlFor="collection-description">{t('reading:collections.dialog.description')}</Label>
            <Textarea
              id="collection-description"
              rows={2}
              value={description}
              maxLength={500}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field>
            <Label htmlFor="collection-deck">{t('reading:collections.dialog.deck')}</Label>
            <NativeSelect id="collection-deck" value={deckId} onChange={(e) => setDeckId(e.target.value)}>
              {isNew ? (
                <NativeSelectOption value={NEW_DECK}>{t('reading:collections.dialog.newDeck')}</NativeSelectOption>
              ) : (
                <NativeSelectOption value={NO_DECK}>{t('reading:collections.dialog.noDeck')}</NativeSelectOption>
              )}
              {decks.map((d) => (
                <NativeSelectOption key={d.id} value={d.id}>
                  {d.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <FieldDescription>{t('reading:collections.dialog.deckHint')}</FieldDescription>
          </Field>

          {!isNew && (
            <div className="grid gap-2 rounded-lg border border-destructive/40 p-3 text-[13px]">
              {readingCount > 0 && (
                <label className="flex items-start gap-2 leading-snug">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0"
                    checked={deleteReadings}
                    onChange={(e) => setDeleteReadings(e.target.checked)}
                  />
                  <span>{t('reading:collections.dialog.deleteReadings', { count: readingCount })}</span>
                </label>
              )}
              <Button type="button" variant="destructive" size="sm" className="justify-self-start" onClick={remove}>
                <Trash2 aria-hidden="true" />
                {t('reading:collections.dialog.delete')}
              </Button>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('reading:collections.dialog.cancel')}
            </Button>
            <Button type="submit" loading={busy} disabled={!name.trim()}>
              {t(isNew ? 'reading:collections.dialog.create' : 'reading:collections.dialog.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

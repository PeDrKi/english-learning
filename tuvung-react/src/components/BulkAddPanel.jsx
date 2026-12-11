import { useEffect, useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Check, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, FieldDescription } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { useData } from '../contexts/useData'
import { useGroups } from '../contexts/useGroups'
import { useToast } from '../contexts/useToast'
import { parseBulkText } from '../lib/bulkParse'
import DeckOptions from './DeckOptions'

export default function BulkAddPanel({ onDirtyChange }) {
  const { t } = useTranslation()
  const { decks, chapters, bulkAddWords } = useData()
  const { groups } = useGroups()
  const toast = useToast()
  const [text, setText] = useState('')
  const [deckId, setDeckId] = useState('')
  const [saving, setSaving] = useState(false)

  const parsed = useMemo(() => parseBulkText(text), [text])

  useEffect(() => {
    onDirtyChange?.(text.trim().length > 0)
  }, [text, onDirtyChange])

  async function handleSave() {
    if (parsed.rows.length === 0) {
      toast(t('words:bulk.toast.noValidRows'), 'error')
      return
    }
    setSaving(true)
    try {
      const result = await bulkAddWords(parsed.rows, deckId || null)
      const message =
        result.skipped > 0
          ? t('words:bulk.toast.addedWithSkipped', { count: result.imported, skipped: result.skipped })
          : t('words:bulk.toast.added', { count: result.imported })
      toast(message, result.imported > 0 ? 'success' : 'error')
      if (result.imported > 0) setText('')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="max-w-[720px]">
      <Field>
        <Label htmlFor="bulk-words">{t('words:bulk.label')}</Label>
        <Textarea
          id="bulk-words"
          className="min-h-44 font-mono"
          rows={8}
          placeholder={t('words:bulk.placeholder')}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <FieldDescription>
          <Trans i18nKey="words:bulk.format" components={{ code: <code className="font-mono text-foreground" /> }} />
        </FieldDescription>
      </Field>

      <Field>
        <Label htmlFor="bulk-deck">{t('words:bulk.deck')}</Label>
        <NativeSelect id="bulk-deck" value={deckId} onChange={(e) => setDeckId(e.target.value)}>
          <DeckOptions decks={decks} chapters={chapters} groups={groups} />
        </NativeSelect>
      </Field>

      {text.trim() && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-success-text">
          <span className="inline-flex items-center gap-1.5">
            <Check className="size-4 shrink-0" aria-hidden="true" />
            {t('words:bulk.validCount', { count: parsed.rows.length })}
          </span>
          {parsed.invalidLines > 0 && (
            <span className="inline-flex items-center gap-1.5 text-gold-text">
              <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
              {t('words:bulk.invalidCount', { count: parsed.invalidLines })}
            </span>
          )}
        </div>
      )}

      {parsed.rows.length > 0 && (
        <div className="divide-y overflow-hidden rounded-lg border">
          {/* key={i} an toàn ở đây: chỉ hiện, không có id thật (chưa lưu), và danh sách này luôn
              được TÍNH LẠI TOÀN BỘ mỗi khi text đổi (không thêm/bớt/sắp xếp từng dòng riêng lẻ). */}
          {parsed.rows.slice(0, 8).map((r, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <div className="flex gap-2.5 px-3 py-2 text-[13px]" key={i}>
              <span className="w-2/5 max-w-40 shrink-0 font-semibold break-words">{r.word}</span>
              <span className="min-w-0 break-words text-muted-foreground">{r.meaning}</span>
            </div>
          ))}
          {parsed.rows.length > 8 && (
            <div className="px-3 py-2 text-center text-xs text-muted-foreground">
              {t('words:bulk.moreCount', { count: parsed.rows.length - 8 })}
            </div>
          )}
        </div>
      )}

      <Button size="lg" className="w-full" onClick={handleSave} loading={saving} disabled={parsed.rows.length === 0}>
        {saving
          ? t('words:bulk.saving')
          : parsed.rows.length > 0
            ? t('words:bulk.save', { count: parsed.rows.length })
            : t('words:bulk.saveNone')}
      </Button>
    </Card>
  )
}

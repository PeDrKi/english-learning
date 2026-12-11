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
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import * as readingCommunityApi from '../api/readingCommunityApi'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'

/**
 * Bật / tắt chia sẻ cộng đồng cho cả BỘ bài đọc (`type = 'collection'`) hoặc một BÀI (`type = 'reading'`).
 * Hỏi: kèm NGUYÊN VĂN (mặc định KHÔNG — chỉ chia sẻ ghi chú + bản dịch, tránh chép nguyên văn sách / báo),
 * kèm bản dịch của mình (mặc định có), với bộ thì thêm mô tả và "chia sẻ cả chủ đề đi kèm" (mặc định có). Phải tích ô cam kết bản quyền mới chia sẻ được.
 *
 * onChanged(patch): báo trạng thái mới ({ is_public, include_translations, description? }) cho nơi mở.
 */
export default function ShareReadingDialog({ type, target, onClose, onChanged, onViewPublic }) {
  const { t } = useTranslation()
  const toast = useToast()
  const isCollection = type === 'collection'
  const [description, setDescription] = useState(target.description || '')
  const [includeTranslations, setIncludeTranslations] = useState(target.include_translations ?? true)
  const [includeContent, setIncludeContent] = useState(target.include_content ?? false)
  const [publishDeck, setPublishDeck] = useState(true)
  const [agreed, setAgreed] = useState(!!target.is_public) // đã công khai trước đó = đã đồng ý
  const [busy, setBusy] = useState(false)

  async function publish(e) {
    e.preventDefault()
    if (busy || !agreed) return
    setBusy(true)
    try {
      const options = isCollection
        ? {
            description: description.trim(),
            include_translations: includeTranslations,
            include_content: includeContent,
            publish_deck: publishDeck && !!target.deck_id,
          }
        : { include_translations: includeTranslations, include_content: includeContent }
      const { data, error } = await readingCommunityApi.publish(type, target.id, options)
      if (error) {
        toast(t('community:readingShare.failed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      const deckFailed = isCollection && options.publish_deck && data?.deck_published === false
      toast(t(deckFailed ? 'community:readingShare.deckNotPublished' : 'community:readingShare.published'), 'success')
      onChanged?.({
        is_public: true,
        include_translations: includeTranslations,
        include_content: includeContent,
        ...(isCollection ? { description: description.trim() } : {}),
      })
      onClose()
    } finally {
      setBusy(false)
    }
  }

  async function unpublish() {
    if (busy) return
    setBusy(true)
    try {
      const { error } = await readingCommunityApi.unpublish(type, target.id)
      if (error) {
        toast(t('community:readingShare.failed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      toast(t('community:readingShare.unpublished'), 'success')
      onChanged?.({ is_public: false })
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isCollection
              ? t('community:readingShare.titleCollection', { name: target.name })
              : t('community:readingShare.titleReading')}
          </DialogTitle>
          <DialogDescription>{t('community:readingShare.intro')}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-3.5" onSubmit={publish}>
          {target.is_public && (
            <p className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm">
              {t('community:readingShare.isPublic')}{' '}
              {onViewPublic && (
                <button type="button" className="text-primary underline" onClick={onViewPublic}>
                  {t('community:readingShare.viewPublic')}
                </button>
              )}
            </p>
          )}
          {isCollection && (
            <Field>
              <Label htmlFor="share-reading-description">{t('community:readingShare.description')}</Label>
              <Textarea
                id="share-reading-description"
                rows={2}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
          )}
          <div className="grid gap-1">
            <label className="flex items-start gap-2 text-sm leading-snug">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0"
                checked={includeContent}
                onChange={(e) => setIncludeContent(e.target.checked)}
              />
              <span>{t('community:readingShare.includeContent')}</span>
            </label>
            <p className="pl-6 text-[12px] text-muted-foreground">{t('community:readingShare.includeContentHint')}</p>
          </div>
          <label className="flex items-start gap-2 text-sm leading-snug">
            <input
              type="checkbox"
              className="mt-0.5 size-4 shrink-0"
              checked={includeTranslations}
              onChange={(e) => setIncludeTranslations(e.target.checked)}
            />
            <span>{t('community:readingShare.includeTranslations')}</span>
          </label>
          {isCollection && target.deck_id && !target.is_public && (
            <label className="flex items-start gap-2 text-sm leading-snug">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0"
                checked={publishDeck}
                onChange={(e) => setPublishDeck(e.target.checked)}
              />
              <span>{t('community:readingShare.publishDeck', { deck: target.deck_name || target.name })}</span>
            </label>
          )}
          {!target.is_public && (
            <label className="flex items-start gap-2 rounded-md border border-primary/40 bg-primary/5 p-2.5 text-[13px] leading-snug">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span>{t('community:readingShare.copyright')}</span>
            </label>
          )}
          {target.is_public && (
            <p className="text-[13px] text-muted-foreground">{t('community:readingShare.unpublishNote')}</p>
          )}
          <DialogFooter className="flex-wrap gap-2">
            {target.is_public && (
              <Button type="button" variant="outline" onClick={unpublish} disabled={busy}>
                {t('community:readingShare.unpublish')}
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('community:readingShare.cancel')}
            </Button>
            <Button type="submit" loading={busy} disabled={!agreed}>
              {t(target.is_public ? 'community:readingShare.update' : 'community:readingShare.publish')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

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
import * as communityApi from '../api/communityApi'
import { useData } from '../contexts/useData'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { LIMITS } from '../lib/limits'

// Bật / tắt chia sẻ cộng đồng cho 1 chủ đề CÁ NHÂN của mình (chỉ từ vựng). Màn tự chứa: gọi thẳng
// api/communityApi rồi tải lại dữ liệu (DataContext.refreshAll) để danh sách chủ đề cập nhật cờ
// công khai và số người đã lưu.
export default function ShareDeckDialog({ deck, onClose }) {
  const { t } = useTranslation()
  const { refreshAll } = useData()
  const toast = useToast()
  const [description, setDescription] = useState(deck.description || '')
  const [agreed, setAgreed] = useState(deck.is_public) // đã công khai từ trước = đã đồng ý điều khoản
  const [revoke, setRevoke] = useState(false)
  const [busy, setBusy] = useState(false)
  const followers = deck.follower_count || 0

  async function run(call, successKey) {
    setBusy(true)
    try {
      const { error } = await call()
      if (error) {
        toast(t('community:share.failed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      toast(t(successKey), 'success')
      await refreshAll()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  const publish = () => run(() => communityApi.publishDeck(deck.id, description.trim()), 'community:share.published')
  const unpublish = () =>
    run(() => communityApi.unpublishDeck(deck.id, { revokeFollowers: revoke }), 'community:share.unpublished')

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('community:share.title', { name: deck.name })}</DialogTitle>
          <DialogDescription>{t('community:share.intro')}</DialogDescription>
          {deck.group_id && <p className="text-[13px] text-gold-text">{t('community:share.groupWarning')}</p>}
        </DialogHeader>
        <div className="grid gap-4">
          <Field>
            <Label htmlFor="share-description">{t('community:share.description')}</Label>
            <Textarea
              id="share-description"
              rows={3}
              maxLength={LIMITS.deckDescription}
              placeholder={t('community:share.descriptionPlaceholder')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          {!deck.is_public && (
            <label className="flex items-start gap-2 text-[13px] leading-snug">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span>{t('community:share.terms')}</span>
            </label>
          )}
          {deck.is_public && (
            <div className="grid gap-2 rounded-lg border p-3 text-[13px]">
              <p>{t('community:share.followers', { count: followers })}</p>
              <p className="text-muted-foreground">{t('community:share.unpublishNote')}</p>
              {followers > 0 && (
                <label className="flex items-start gap-2 leading-snug">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0"
                    checked={revoke}
                    onChange={(e) => setRevoke(e.target.checked)}
                  />
                  <span>{t('community:share.revoke', { count: followers })}</span>
                </label>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          {deck.is_public && (
            <Button variant={revoke ? 'destructive' : 'outline'} loading={busy} onClick={unpublish}>
              {t('community:share.unpublish')}
            </Button>
          )}
          <Button loading={busy} disabled={!agreed} onClick={publish}>
            {deck.is_public ? t('community:share.save') : t('community:share.publish')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

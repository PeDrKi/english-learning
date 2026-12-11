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
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { LIMITS } from '../lib/limits'

// Báo cáo vi phạm cho quản trị viên. targetType: 'deck' | 'comment' | 'suggestion' | 'reading_collection' |
// 'reading' | 'reading_comment'.
export default function ReportDialog({ targetType, targetId, onClose }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [reason, setReason] = useState('')
  const [copyright, setCopyright] = useState(false)
  const [sending, setSending] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (sending) return
    setSending(true)
    try {
      const text = [copyright ? t('community:report.copyrightPrefix') : '', reason.trim()].filter(Boolean).join(' ')
      const { error } = await communityApi.reportContent(targetType, targetId, text)
      if (error) {
        toast(t('community:report.failed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      toast(t('community:report.sent'), 'success')
      onClose()
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(`community:report.title.${targetType}`)}</DialogTitle>
          <DialogDescription>{t('community:report.intro')}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={submit}>
          <label className="flex items-start gap-2 text-sm leading-snug">
            <input
              type="checkbox"
              className="mt-0.5 size-4 shrink-0"
              checked={copyright}
              onChange={(e) => setCopyright(e.target.checked)}
            />
            <span>{t('community:report.copyright')}</span>
          </label>
          <Field>
            <Label htmlFor="report-reason">{t('community:report.reason')}</Label>
            <Textarea
              id="report-reason"
              rows={3}
              maxLength={LIMITS.comment}
              placeholder={t('community:report.reasonPlaceholder')}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit" variant="destructive" loading={sending}>
              {t('community:report.send')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

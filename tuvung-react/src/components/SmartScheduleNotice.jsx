import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSettings } from '../contexts/useSettings'

/**
 * Thông báo giới thiệu "lịch ôn thông minh" — hiện MỘT lần cho mỗi tài khoản (cả người mới đăng ký lẫn
 * người dùng cũ khi mở app sau bản cập nhật), cho tới khi bấm "Đã hiểu" hoặc "Tìm hiểu thêm". Chỉ hiện
 * khi đã tải xong cài đặt (biết chắc người học chưa xem).
 */
export default function SmartScheduleNotice({ onLearnMore }) {
  const { t } = useTranslation()
  const ctx = useSettings()
  const [dismissed, setDismissed] = useState(false)
  const open = !!ctx?.loaded && !ctx.settings.mlNoticeSeenAt && !dismissed

  function acknowledge() {
    setDismissed(true)
    ctx.updateSettings({ mlNoticeSeenAt: new Date().toISOString() })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && acknowledge()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Badge>{t('smart:newBadge')}</Badge>
            {t('smart:notice.title')}
          </DialogTitle>
          <DialogDescription>{t('smart:notice.text')}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 text-sm">
          <p>{t('smart:notice.off')}</p>
          <p className="text-muted-foreground">{t('smart:notice.honest')}</p>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              acknowledge()
              onLearnMore?.()
            }}
          >
            {t('smart:notice.more')}
          </Button>
          <Button onClick={acknowledge}>{t('smart:notice.ok')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

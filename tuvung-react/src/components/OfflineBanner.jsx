import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useData } from '../contexts/useData'

// Dải thông báo trạng thái kết nối — chỉ hiện khi đang ngoại tuyến hoặc còn kết quả học chưa
// gửi lên máy chủ. role="status" để trình đọc màn hình đọc lên khi trạng thái đổi, không ngắt lời.
export default function OfflineBanner() {
  const { t } = useTranslation()
  const { offline, pendingSyncCount, refreshAll } = useData()
  const [retrying, setRetrying] = useState(false)

  if (!offline && pendingSyncCount === 0) return null

  async function handleRetry() {
    setRetrying(true)
    try {
      await refreshAll()
    } finally {
      setRetrying(false)
    }
  }

  // Thẻ trong chuỗi dịch: <b> = in đậm, <wide> = phần chỉ hiện trên màn hình rộng.
  const tags = { b: <strong />, wide: <span className="max-[720px]:hidden" /> }

  // Gọn 1 dòng: dải này nằm ngay trên thẻ đang học — càng cao càng đẩy nút chấm điểm xuống khỏi
  // màn hình điện thoại. Lời giải thích dài chỉ hiện trên màn hình rộng (mốc 720px = mốc app
  // chuyển sang bố cục điện thoại).
  return (
    <Alert
      role="status"
      className={cn(
        'mb-3.5 flex flex-wrap items-center gap-2.5 border-l-4 px-3.5 py-2.5 text-[13px] max-[720px]:flex-nowrap max-[720px]:px-3 max-[720px]:py-2',
        offline ? 'border-l-destructive' : 'border-l-success',
      )}
    >
      <span className="min-w-0 flex-1">
        {!offline ? (
          t('shell:offline.syncing', { count: pendingSyncCount })
        ) : pendingSyncCount > 0 ? (
          <Trans i18nKey="shell:offline.pending" count={pendingSyncCount} components={tags} />
        ) : (
          <Trans i18nKey="shell:offline.usingLocal" components={tags} />
        )}
      </span>
      {offline && (
        <Button
          variant="outline"
          size="sm"
          onClick={handleRetry}
          loading={retrying}
          aria-label={t('shell:offline.retryLabel')}
        >
          {retrying ? t('shell:offline.retrying') : t('common:actions.retry')}
        </Button>
      )}
    </Alert>
  )
}

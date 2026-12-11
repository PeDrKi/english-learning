import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import ErrorPage from './ErrorPage'
import { suggestTab } from '../lib/routes'
import { apiErrorMessage, loadErrorKind } from '../lib/apiErrors'

// Các trang lỗi theo từng mã. Mỗi trang nói rõ chuyện gì xảy ra và đưa SẴN nút tới chỗ nên đi
// tiếp — không bắt người dùng tự đoán phải bấm Back hay sửa địa chỉ.

// 404 — địa chỉ không có trong app. URL giữ nguyên để người dùng thấy mình đã gõ gì.
export function NotFoundPage({ onSelectTab, isSuperAdmin = false }) {
  const { t } = useTranslation()
  const path = window.location.pathname
  const suggestion = suggestTab(path, { includeAdmin: isSuperAdmin })
  const home = (
    <Button key="home" variant={suggestion ? 'outline' : 'default'} onClick={() => onSelectTab('study')}>
      {t('shell:errorPages.goStudy')}
    </Button>
  )
  return (
    <ErrorPage
      code="404"
      title={t('shell:errorPages.notFound.title')}
      text={t('shell:errorPages.notFound.text')}
      actions={
        suggestion
          ? [
              <Button key="suggest" onClick={() => onSelectTab(suggestion)}>
                {t('shell:errorPages.notFound.open', { page: t(`nav:tabs.${suggestion}`) })}
              </Button>,
              home,
            ]
          : [
              home,
              <Button key="list" variant="outline" onClick={() => onSelectTab('list')}>
                {t('shell:errorPages.notFound.openList')}
              </Button>,
            ]
      }
    >
      <p className="mt-3 max-w-full truncate rounded-md bg-muted px-2.5 py-1 font-mono text-[13px] text-muted-foreground">
        {path}
      </p>
    </ErrorPage>
  )
}

// 403 — có trang nhưng tài khoản không đủ quyền (hiện chỉ có trang Quản trị).
export function ForbiddenPage({ onSelectTab }) {
  const { t } = useTranslation()
  return (
    <ErrorPage
      code="403"
      icon="🔒"
      title={t('shell:errorPages.forbidden.title')}
      text={t('shell:errorPages.forbidden.text')}
      actions={<Button onClick={() => onSelectTab('study')}>{t('shell:errorPages.goStudy')}</Button>}
    />
  )
}

// Mở app mà không tải được dữ liệu (và trên máy không có bản sao để dùng tạm). Trước đây trường
// hợp này rơi thẳng vào màn "Chào mừng — tạo chủ đề đầu tiên" như thể tài khoản trống trơn, dễ làm
// người học tưởng mất hết từ.
export function LoadErrorPage({ error, onRetry, onSignOut }) {
  const { t } = useTranslation()
  const kind = loadErrorKind(error) || 'unknown'
  const [retrying, setRetrying] = useState(false)

  async function retry() {
    if (retrying) return
    setRetrying(true)
    try {
      await onRetry()
    } finally {
      setRetrying(false)
    }
  }

  // Mất mạng: có mạng lại là tự tải lại, không bắt người dùng phải nhớ quay lại bấm.
  useEffect(() => {
    if (kind !== 'offline') return
    const onOnline = () => onRetry()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [kind, onRetry])

  const code = kind === 'offline' ? undefined : kind === 'unknown' ? undefined : String(error.status)
  const icon = { offline: '📡', rateLimited: '⏳', server: '🛠️', unknown: '😵' }[kind]
  const text = kind === 'unknown' ? apiErrorMessage(error) : t(`shell:errorPages.load.${kind}.text`)

  return (
    <ErrorPage
      fullscreen
      code={code}
      icon={icon}
      title={t(`shell:errorPages.load.${kind}.title`)}
      text={text}
      actions={[
        <Button key="retry" loading={retrying} onClick={retry}>
          {t('common:actions.retry')}
        </Button>,
        <Button key="out" variant="ghost" onClick={onSignOut}>
          {t('shell:errorPages.signOut')}
        </Button>,
      ]}
    >
      <p className="mt-3 text-[13px] text-muted-foreground">{t('shell:errorPages.load.safe')}</p>
    </ErrorPage>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import * as communityApi from '../api/communityApi'
import { useConfirm } from '../contexts/useConfirm'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { formatPublicName } from '../lib/publicName'
import EmptyState from './EmptyState'
import PanelLoading from './PanelLoading'

const STATUSES = ['open', 'resolved', 'dismissed', 'all']
// Loại nội dung → đường dẫn kiểm duyệt ở BE (/admin/community/<kind>/:id/hide|unhide).
const HIDE_KIND = {
  deck: 'decks',
  comment: 'comments',
  reading_collection: 'reading-collections',
  reading: 'readings',
  reading_comment: 'reading-comments',
}

// Tab "Kiểm duyệt cộng đồng" của trang Quản trị (chỉ super admin): báo cáo vi phạm kèm nội dung bị
// báo cáo; ẩn / bỏ ẩn chủ đề hoặc nhận xét, chặn / bỏ chặn người tạo ra nội dung, đóng báo cáo.
export default function ModerationSection() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const confirmDialog = useConfirm()
  const [status, setStatus] = useState('open')
  const [reports, setReports] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async (s) => {
    const { data, error } = await communityApi.listReports(s)
    setReports(error ? [] : data)
  }, [])
  useEffect(() => {
    let alive = true
    communityApi.listReports(status).then(({ data, error }) => alive && setReports(error ? [] : data))
    return () => {
      alive = false
    }
  }, [status])

  async function act(r, call, { confirmKey } = {}) {
    if (confirmKey) {
      const ok = await confirmDialog(
        t(`admin:moderation.confirm.${confirmKey}.title`),
        t(`admin:moderation.confirm.${confirmKey}.text`),
        {
          okLabel: t(`admin:moderation.actions.${confirmKey}`),
          danger: true,
        },
      )
      if (!ok) return
    }
    setBusyId(r.id)
    try {
      const { error } = await call()
      if (error) toast(t('admin:moderation.failed', { message: apiErrorMessage(error) }), 'error')
      else toast(t('admin:moderation.done'), 'success')
      await load(status)
    } finally {
      setBusyId(null)
    }
  }

  const time = (iso) =>
    new Date(iso).toLocaleString(i18n.language === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' })

  return (
    <div className="grid gap-4">
      <NativeSelect
        wrapperClassName="w-fit"
        aria-label={t('admin:moderation.filter')}
        value={status}
        onChange={(e) => setStatus(e.target.value)}
      >
        {STATUSES.map((s) => (
          <NativeSelectOption key={s} value={s}>
            {t(`admin:moderation.status.${s}`)}
          </NativeSelectOption>
        ))}
      </NativeSelect>

      {reports === null ? (
        <PanelLoading />
      ) : reports.length === 0 ? (
        <EmptyState icon="🛡️" title={t('admin:moderation.empty')} />
      ) : (
        <ul className="grid gap-3">
          {reports.map((r) => {
            const target = r.target
            const kind = HIDE_KIND[r.target_type]
            return (
              <li key={r.id} className="grid gap-2 rounded-lg border bg-secondary/40 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <Badge variant="secondary">{t(`admin:moderation.type.${r.target_type}`)}</Badge>
                  <Badge variant={r.status === 'open' ? 'warning' : 'outline'}>
                    {t(`admin:moderation.status.${r.status}`)}
                  </Badge>
                  {target?.hidden && <Badge variant="destructive">{t('admin:moderation.hidden')}</Badge>}
                  {target?.owner_blocked && <Badge variant="destructive">{t('admin:moderation.blocked')}</Badge>}
                  <span className="text-muted-foreground">
                    {t('admin:moderation.reportedBy', { name: formatPublicName(t, r.reporter_name, r.reporter_tag) })} ·{' '}
                    {time(r.created_at)}
                  </span>
                </div>
                {target ? (
                  <div className="grid gap-0.5 rounded-md border bg-background/40 px-3 py-2">
                    <div className="font-semibold break-words">{target.title}</div>
                    {target.text && (
                      <div className="break-words whitespace-pre-line text-muted-foreground">{target.text}</div>
                    )}
                    <div className="text-[12px] text-muted-foreground">
                      {t('admin:moderation.author', { name: formatPublicName(t, target.owner_name, target.owner_tag) })}
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">{t('admin:moderation.gone')}</p>
                )}
                {r.reason && <p className="break-words">💬 {r.reason}</p>}
                <div className="flex flex-wrap justify-end gap-2">
                  {target && kind && (
                    <Button
                      size="sm"
                      variant={target.hidden ? 'outline' : 'destructive'}
                      disabled={busyId === r.id}
                      onClick={() =>
                        act(r, () => communityApi.moderate(kind, r.target_id, target.hidden ? 'unhide' : 'hide'), {
                          confirmKey: target.hidden ? undefined : 'hide',
                        })
                      }
                    >
                      {t(target.hidden ? 'admin:moderation.actions.unhide' : 'admin:moderation.actions.hide')}
                    </Button>
                  )}
                  {target?.owner_id && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === r.id}
                      onClick={() =>
                        act(
                          r,
                          () =>
                            communityApi.moderate('users', target.owner_id, target.owner_blocked ? 'unblock' : 'block'),
                          {
                            confirmKey: target.owner_blocked ? undefined : 'block',
                          },
                        )
                      }
                    >
                      {t(target.owner_blocked ? 'admin:moderation.actions.unblock' : 'admin:moderation.actions.block')}
                    </Button>
                  )}
                  {r.status === 'open' && (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === r.id}
                        onClick={() => act(r, () => communityApi.closeReport(r.id, 'dismissed'))}
                      >
                        {t('admin:moderation.actions.dismiss')}
                      </Button>
                      <Button
                        size="sm"
                        disabled={busyId === r.id}
                        onClick={() => act(r, () => communityApi.closeReport(r.id, 'resolved'))}
                      >
                        {t('admin:moderation.actions.resolve')}
                      </Button>
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

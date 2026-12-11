import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LayoutDashboard, ShieldAlert, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import * as adminApi from '../api/adminApi'
import { useAuth } from '../contexts/useAuth'
import { useConfirm } from '../contexts/useConfirm'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { formatDate } from '../lib/format'
import { systemRoleLabel } from '../lib/roles'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import PanelLoading from './PanelLoading'
import { MOTION } from '../lib/motion'

const SEARCH_DELAY_MS = 350 // chờ người dùng ngừng gõ rồi mới tìm

const ROLE_BADGE_VARIANT = { super_admin: 'default', admin: 'warning' }

// Biểu đồ kéo theo thư viện recharts (nặng) — chỉ tải khi mở tab Tổng quan.
const AdminOverview = lazy(() => import('./AdminOverview'))
const ModerationSection = lazy(() => import('./ModerationSection'))

// Tab "Quản trị" — chỉ super admin thấy (Rail ẩn tab với người khác; BE vẫn là nơi chặn thật).
export default function AdminPanel() {
  const { t } = useTranslation()
  return (
    <>
      <PageHeader title={t('admin:header.title')} description={t('admin:header.description')} />
      <Tabs defaultValue="overview">
        <TabsList className="w-full sm:w-fit" aria-label={t('admin:tabs.label')}>
          <TabsTrigger value="overview">
            <LayoutDashboard aria-hidden="true" />
            {t('admin:tabs.overview')}
          </TabsTrigger>
          <TabsTrigger value="users">
            <Users aria-hidden="true" />
            {t('admin:tabs.users')}
          </TabsTrigger>
          <TabsTrigger value="moderation">
            <ShieldAlert aria-hidden="true" />
            {t('admin:tabs.moderation')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <Suspense fallback={<PanelLoading />}>
            <AdminOverview />
          </Suspense>
        </TabsContent>
        <TabsContent value="users">
          <UsersSection />
        </TabsContent>
        <TabsContent value="moderation">
          <Suspense fallback={<PanelLoading />}>
            <ModerationSection />
          </Suspense>
        </TabsContent>
      </Tabs>
    </>
  )
}

// Xem danh sách tài khoản, bổ nhiệm/gỡ admin, khoá/mở khoá, xoá tài khoản.
function UsersSection() {
  const { t } = useTranslation()
  const { user: me } = useAuth()
  const toast = useToast()
  const confirmDialog = useConfirm()
  const [query, setQuery] = useState('')
  const [users, setUsers] = useState(null) // null = đang tải lần đầu
  const [nextCursor, setNextCursor] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [busyId, setBusyId] = useState(null) // tài khoản đang chờ máy chủ (chặn bấm đúp)
  const requestSeq = useRef(0) // bỏ qua kết quả của lần tìm cũ về muộn

  // Tải trang đầu mỗi khi ô tìm kiếm đổi (có độ trễ để không gọi máy chủ sau từng phím).
  useEffect(() => {
    const seq = ++requestSeq.current
    const timer = setTimeout(
      () => {
        adminApi.listUsers({ q: query.trim() }).then(({ data, error }) => {
          if (seq !== requestSeq.current) return
          if (error) {
            setLoadError(error)
            return
          }
          setLoadError(null)
          setUsers(data.items)
          setNextCursor(data.next_cursor)
        })
      },
      query ? SEARCH_DELAY_MS : 0,
    )
    return () => clearTimeout(timer)
  }, [query])

  async function handleLoadMore() {
    setLoadingMore(true)
    const seq = requestSeq.current
    const { data, error } = await adminApi.listUsers({ q: query.trim(), cursor: nextCursor })
    setLoadingMore(false)
    if (seq !== requestSeq.current) return
    if (error) {
      toast(t('admin:users.loadMoreFailed', { message: apiErrorMessage(error) }), 'error')
      return
    }
    setUsers((prev) => [...prev, ...data.items])
    setNextCursor(data.next_cursor)
  }

  // Gọi 1 thao tác ghi cho 1 tài khoản; thành công → thay dòng đó bằng dữ liệu mới từ máy chủ.
  async function mutate(target, action, successText) {
    setBusyId(target.id)
    const { data, error } = await action()
    setBusyId(null)
    if (error) {
      toast(apiErrorMessage(error), 'error')
      return
    }
    setUsers((prev) => prev.map((u) => (u.id === target.id ? data : u)))
    toast(successText, 'success')
  }

  async function handleToggleAdmin(target) {
    const makeAdmin = target.role !== 'admin'
    const ok = await confirmDialog(
      makeAdmin ? t('admin:users.makeAdminConfirm.title') : t('admin:users.removeAdminConfirm.title'),
      makeAdmin
        ? t('admin:users.makeAdminConfirm.text', { email: target.email })
        : t('admin:users.removeAdminConfirm.text', { email: target.email }),
      { okLabel: makeAdmin ? t('admin:users.makeAdminConfirm.ok') : t('admin:users.removeAdminConfirm.ok') },
    )
    if (!ok) return
    mutate(
      target,
      () => adminApi.setUserRole(target.id, makeAdmin ? 'admin' : 'user'),
      makeAdmin
        ? t('admin:users.toast.madeAdmin', { email: target.email })
        : t('admin:users.toast.removedAdmin', { email: target.email }),
    )
  }

  async function handleToggleDisabled(target) {
    const lock = !target.disabled_at
    const ok = await confirmDialog(
      lock ? t('admin:users.lockConfirm.title') : t('admin:users.unlockConfirm.title'),
      lock
        ? t('admin:users.lockConfirm.text', { email: target.email })
        : t('admin:users.unlockConfirm.text', { email: target.email }),
      { okLabel: lock ? t('admin:users.lock') : t('admin:users.unlock'), danger: lock },
    )
    if (!ok) return
    mutate(
      target,
      () => adminApi.setUserDisabled(target.id, lock),
      lock
        ? t('admin:users.toast.locked', { email: target.email })
        : t('admin:users.toast.unlocked', { email: target.email }),
    )
  }

  async function handleDelete(target) {
    const ok = await confirmDialog(
      t('admin:users.deleteConfirm.title'),
      t('admin:users.deleteConfirm.text', { email: target.email, count: Number(target.word_count) || 0 }),
      { okLabel: t('admin:users.deleteConfirm.ok'), danger: true },
    )
    if (!ok) return
    setBusyId(target.id)
    const { error } = await adminApi.deleteUser(target.id)
    setBusyId(null)
    if (error) {
      toast(apiErrorMessage(error), 'error')
      return
    }
    setUsers((prev) => prev.filter((u) => u.id !== target.id))
    toast(t('admin:users.toast.deleted', { email: target.email }), 'success')
  }

  return (
    <div className="grid gap-4">
      <Card>
        <Field>
          <Label htmlFor="admin-user-search">{t('admin:users.searchLabel')}</Label>
          <Input
            id="admin-user-search"
            className="@3xl/main:max-w-[380px]"
            type="search"
            placeholder={t('admin:users.searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </Field>
      </Card>

      {loadError ? (
        <EmptyState icon="⚠️" title={t('admin:users.loadFailedTitle')} sub={apiErrorMessage(loadError)} />
      ) : users === null ? (
        <p className="text-[13px] text-muted-foreground">{t('common:status.loading')}</p>
      ) : users.length === 0 ? (
        <EmptyState icon="🔍" title={t('admin:users.emptyTitle')} sub={t('admin:users.emptySub')} />
      ) : (
        <Card>
          {/* Danh sách thay vì bảng: vùng nội dung hẹp (tối đa ~840px) không đủ chỗ cho 6 cột kèm 3 nút
              mà không phải cuộn ngang. Mỗi tài khoản 1 dòng: thông tin bên trái, thao tác bên phải
              (điện thoại: xếp dọc). */}
          <ul aria-label={t('admin:users.listLabel')} className={cn('divide-y', MOTION.stagger)}>
            {users.map((u) => {
              const isMe = u.id === me?.id
              // Không thao tác được trên chính mình và trên super admin khác (BE cũng chặn).
              const locked = isMe || u.is_super_admin
              const busy = busyId === u.id
              return (
                <li
                  key={u.id}
                  // -mx-2 px-2: nền khi rê chuột tràn ra sát mép thẻ thay vì hụt vào trong.
                  className={cn(
                    '-mx-2 flex flex-col gap-2.5 rounded-md px-2 py-3 transition-colors hover:bg-secondary/50',
                    'sm:flex-row sm:items-center sm:justify-between sm:gap-4',
                  )}
                >
                  <div className="grid min-w-0 gap-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                      <span
                        className={cn(
                          'min-w-0 text-sm font-medium break-all',
                          u.disabled_at && 'text-muted-foreground line-through',
                        )}
                      >
                        {u.display_name && <span className="break-words">{u.display_name} · </span>}
                        {u.email}
                        {isMe && t('admin:users.youSuffix')}
                      </span>
                      <Badge variant={ROLE_BADGE_VARIANT[u.role] || 'outline'}>{systemRoleLabel(u.role)}</Badge>
                      {u.disabled_at && <Badge variant="destructive">{t('admin:users.lockedBadge')}</Badge>}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span>{t('admin:users.wordCount', { count: Number(u.word_count) || 0 })}</span>
                      <span>{t('admin:users.registered', { date: formatDate(u.created_at) })}</span>
                      <span>{t('admin:users.lastSignIn', { date: formatDate(u.last_active_at) })}</span>
                    </div>
                  </div>
                  {!locked && (
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button variant="outline" size="sm" disabled={busy} onClick={() => handleToggleAdmin(u)}>
                        {u.role === 'admin' ? t('admin:users.removeAdmin') : t('admin:users.makeAdmin')}
                      </Button>
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => handleToggleDisabled(u)}>
                        {u.disabled_at ? t('admin:users.unlock') : t('admin:users.lock')}
                      </Button>
                      <Button variant="outline-destructive" size="sm" disabled={busy} onClick={() => handleDelete(u)}>
                        {t('common:actions.delete')}
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          {nextCursor && (
            <Button variant="ghost" size="sm" className="self-start" disabled={loadingMore} onClick={handleLoadMore}>
              {loadingMore ? t('common:status.loading') : t('common:actions.loadMore')}
            </Button>
          )}
          <p className="text-[13px] text-muted-foreground">{t('admin:users.superAdminNote')}</p>
        </Card>
      )}
    </div>
  )
}

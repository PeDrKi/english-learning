import { useEffect, useState } from 'react'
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
import { Field, FieldDescription, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import * as authApi from '../api/authApi'
import { useAuth } from '../contexts/useAuth'
import { useConfirm } from '../contexts/useConfirm'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { formatDateTime } from '../lib/format'
import { LIMITS } from '../lib/limits'
import { isSystemAdminUser, systemRoleLabel } from '../lib/roles'
import { describeUserAgent } from '../lib/userAgent'

// Màn "Tài khoản": đổi tên hiển thị, đổi mật khẩu, xem/đăng xuất các thiết bị đang đăng nhập, xoá tài khoản.
export default function AccountModal({ onClose }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="sm:max-w-lg lg:max-w-3xl"
        // Mặc định Radix focus ô đầu tiên (mật khẩu hiện tại) → điện thoại bật bàn phím che gần hết
        // hộp thoại ngay khi mở. Đưa focus vào chính hộp thoại; Tab kế tiếp vẫn tới ô đó.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          e.currentTarget.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle className="break-words">{user?.display_name || t('account:title')}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-2 break-all">
            {user?.email}
            {isSystemAdminUser(user) && <Badge variant="warning">{systemRoleLabel(user.role)}</Badge>}
          </DialogDescription>
        </DialogHeader>

        <Separator />
        {/* Màn hình rộng: đổi mật khẩu + vùng nguy hiểm ở cột trái, thiết bị đang đăng nhập ở cột
            phải — hộp thoại cao vừa màn hình thay vì phải cuộn trong khi hai bên còn trống. */}
        <div className="grid gap-5 lg:grid-cols-2 lg:gap-x-8">
          <div className="grid content-start gap-5">
            <DisplayNameSection />
            <Separator />
            <ChangePasswordSection />
            <Separator />
            <DeleteAccountSection />
          </div>
          <SessionsSection className="max-lg:border-t max-lg:pt-5 lg:border-l lg:pl-8" />
        </div>
      </DialogContent>
    </Dialog>
  )
}

function DisplayNameSection() {
  const { t } = useTranslation()
  const { user, updateDisplayName } = useAuth()
  const toast = useToast()
  const saved = user?.display_name ?? ''
  const [name, setName] = useState(saved)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const unchanged = name.trim().replace(/\s+/g, ' ') === saved

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await updateDisplayName(name)
      toast(t('account:profile.saved'), 'success')
    } catch (err) {
      setError(apiErrorMessage(err) || t('errors:unknown'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="grid gap-3" aria-labelledby="account-profile-title">
      <h3 id="account-profile-title" className="text-sm font-semibold">
        {t('account:profile.heading')}
      </h3>
      <form className="grid gap-4" onSubmit={handleSubmit}>
        <Field>
          <Label htmlFor="account-display-name">{t('account:profile.label')}</Label>
          <Input
            id="account-display-name"
            autoComplete="nickname"
            maxLength={LIMITS.displayName}
            placeholder={user?.email}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <FieldDescription>{t('account:profile.hint', { max: LIMITS.displayName })}</FieldDescription>
        </Field>
        <FieldError className="empty:hidden">{error || ''}</FieldError>
        <Button type="submit" className="sm:justify-self-start" loading={busy} disabled={unchanged}>
          {t('account:profile.submit')}
        </Button>
      </form>
    </section>
  )
}

function ChangePasswordSection() {
  const { t } = useTranslation()
  const { changePassword } = useAuth()
  const toast = useToast()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    if (next.length < LIMITS.passwordMin) {
      setError(t('account:password.tooShort', { min: LIMITS.passwordMin }))
      return
    }
    if (next !== confirm) {
      setError(t('account:password.mismatch'))
      return
    }
    setBusy(true)
    try {
      await changePassword(current, next)
      setCurrent('')
      setNext('')
      setConfirm('')
      toast(t('account:password.changed'), 'success')
    } catch (err) {
      setError(apiErrorMessage(err) || t('errors:unknown'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="grid gap-3" aria-labelledby="account-password-title">
      <h3 id="account-password-title" className="text-sm font-semibold">
        {t('account:password.heading')}
      </h3>
      <form className="grid gap-4" onSubmit={handleSubmit}>
        <Field>
          <Label htmlFor="account-current-password">{t('account:password.current')}</Label>
          <Input
            id="account-current-password"
            type="password"
            required
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </Field>
        <Field>
          <Label htmlFor="account-new-password">{t('account:password.new')}</Label>
          <Input
            id="account-new-password"
            type="password"
            required
            minLength={LIMITS.passwordMin}
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
          <FieldDescription>{t('account:password.minHint', { min: LIMITS.passwordMin })}</FieldDescription>
        </Field>
        <Field>
          <Label htmlFor="account-confirm-password">{t('account:password.confirm')}</Label>
          <Input
            id="account-confirm-password"
            type="password"
            required
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
        {/* Vùng role="alert" luôn có mặt (kể cả khi rỗng) để trình đọc màn hình đọc lỗi ngay khi nó xuất hiện. */}
        <FieldError className="empty:hidden">{error || ''}</FieldError>
        <Button type="submit" className="sm:justify-self-start" loading={busy}>
          {t('account:password.submit')}
        </Button>
      </form>
    </section>
  )
}

function SessionsSection({ className }) {
  const { t } = useTranslation()
  const toast = useToast()
  const confirmDialog = useConfirm()
  const [sessions, setSessions] = useState(null) // null = đang tải
  const [loadError, setLoadError] = useState(null)

  useEffect(() => {
    let cancelled = false
    authApi.listSessions().then(({ data, error }) => {
      if (cancelled) return
      if (error) setLoadError(error)
      else setSessions(data || [])
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleRevoke(session) {
    const { error } = await authApi.revokeSession(session.id)
    if (error) {
      toast(t('account:sessions.revokeFailed', { message: apiErrorMessage(error) }), 'error')
      return
    }
    setSessions((prev) => prev.filter((s) => s.id !== session.id))
    toast(t('account:sessions.revoked'), 'success')
  }

  async function handleRevokeOthers() {
    const ok = await confirmDialog(
      t('account:sessions.othersConfirm.title'),
      t('account:sessions.othersConfirm.text'),
      { okLabel: t('account:sessions.othersConfirm.ok') },
    )
    if (!ok) return
    const { error } = await authApi.revokeOtherSessions()
    if (error) {
      toast(t('account:sessions.revokeFailed', { message: apiErrorMessage(error) }), 'error')
      return
    }
    setSessions((prev) => prev.filter((s) => s.current))
    toast(t('account:sessions.revokedOthers'), 'success')
  }

  const others = (sessions || []).filter((s) => !s.current)

  return (
    <section className={cn('grid content-start gap-3', className)} aria-labelledby="account-sessions-title">
      <h3 id="account-sessions-title" className="text-sm font-semibold">
        {t('account:sessions.heading')}
      </h3>
      {loadError ? (
        <p className="text-[13px] text-muted-foreground">
          {t('account:sessions.loadFailed', { message: apiErrorMessage(loadError) })}
        </p>
      ) : sessions === null ? (
        <p className="text-[13px] text-muted-foreground">{t('common:status.loading')}</p>
      ) : (
        <>
          <ul className="grid gap-1.5">
            {sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-2.5 rounded-lg border px-3 py-2.5">
                <div className="min-w-40 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    {describeUserAgent(s.user_agent)}
                    {s.current && <Badge variant="success">{t('account:sessions.thisDevice')}</Badge>}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {t('account:sessions.activity', {
                      signedIn: formatDateTime(s.created_at),
                      lastActive: formatDateTime(s.last_active_at),
                    })}
                  </div>
                </div>
                {!s.current && (
                  <Button variant="outline" size="sm" onClick={() => handleRevoke(s)}>
                    {t('account:sessions.signOut')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {others.length > 0 && (
            <Button variant="ghost" size="sm" className="justify-self-start" onClick={handleRevokeOthers}>
              {t('account:sessions.signOutOthers')}
            </Button>
          )}
          <p className="text-[13px] text-muted-foreground">{t('account:sessions.delayNote')}</p>
        </>
      )}
    </section>
  )
}

function DeleteAccountSection() {
  const { t } = useTranslation()
  const { deleteAccount } = useAuth()
  const confirmDialog = useConfirm()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    const ok = await confirmDialog(t('account:delete.confirm.title'), t('account:delete.confirm.text'), {
      okLabel: t('account:delete.confirm.ok'),
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    try {
      await deleteAccount(password) // thành công → app tự quay về màn đăng nhập
    } catch (err) {
      setError(apiErrorMessage(err) || t('errors:unknown'))
      setBusy(false)
    }
  }

  return (
    <section className="grid gap-3 rounded-lg border border-destructive/50 p-4" aria-labelledby="account-delete-title">
      <h3 id="account-delete-title" className="text-sm font-semibold text-destructive-foreground">
        {t('account:delete.heading')}
      </h3>
      <p className="text-[13px] text-muted-foreground">{t('account:delete.description')}</p>
      {!open ? (
        <Button variant="outline-destructive" size="sm" className="justify-self-start" onClick={() => setOpen(true)}>
          {t('account:delete.open')}
        </Button>
      ) : (
        <form className="grid gap-4" onSubmit={handleSubmit}>
          <Field>
            <Label htmlFor="account-delete-password">{t('account:delete.passwordLabel')}</Label>
            <Input
              id="account-delete-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <FieldError className="empty:hidden">{error || ''}</FieldError>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit" variant="destructive" loading={busy}>
              {t('account:delete.submit')}
            </Button>
          </DialogFooter>
        </form>
      )}
    </section>
  )
}

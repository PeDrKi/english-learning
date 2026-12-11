import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, FieldDescription, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '../contexts/useAuth'
import { translateAuthError } from '../lib/authErrors'
import { LIMITS } from '../lib/limits'
import LanguageToggleButton from './LanguageToggleButton'
import ThemeToggleButton from './ThemeToggleButton'

export default function ResetPasswordScreen() {
  const { t } = useTranslation()
  const { updatePassword, finishRecovery } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  // 'tooShort' | 'mismatch' | { error } — lưu LOẠI lỗi (không lưu chuỗi đã dịch) để thông báo đổi
  // theo khi người dùng đổi ngôn ngữ ngay trên màn này.
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    if (password.length < LIMITS.passwordMin) {
      setError('tooShort')
      return
    }
    if (password !== confirm) {
      setError('mismatch')
      return
    }
    setBusy(true)
    try {
      await updatePassword(password)
      setDone(true)
    } catch (err) {
      setError({ error: err })
    } finally {
      setBusy(false)
    }
  }

  const errorText = !error
    ? ''
    : error === 'tooShort'
      ? t('auth:reset.tooShort', { count: LIMITS.passwordMin })
      : error === 'mismatch'
        ? t('auth:reset.mismatch')
        : translateAuthError(error.error)

  return (
    <div className="relative flex min-h-dvh items-center justify-center pt-[calc(24px_+_env(safe-area-inset-top))] pr-[calc(24px_+_env(safe-area-inset-right))] pb-[calc(24px_+_env(safe-area-inset-bottom))] pl-[calc(24px_+_env(safe-area-inset-left))] max-[400px]:pr-[calc(16px_+_env(safe-area-inset-right))] max-[400px]:pl-[calc(16px_+_env(safe-area-inset-left))]">
      <div className="absolute top-[calc(16px_+_env(safe-area-inset-top))] right-[calc(16px_+_env(safe-area-inset-right))] flex items-center gap-1">
        <LanguageToggleButton />
        <ThemeToggleButton />
      </div>
      <Card className="w-full max-w-[380px] gap-0 px-7 py-9 max-[400px]:px-5">
        <div className="mb-1.5 font-serif text-[15px] tracking-[0.12em] text-gold-text uppercase">
          {t('common:appName')}
        </div>
        <h1 className="mb-6 font-serif text-3xl font-semibold">{t('auth:reset.title')}</h1>

        {done ? (
          <div className="grid gap-4">
            <Alert variant="success" role="status">
              <AlertDescription>{t('auth:reset.done')}</AlertDescription>
            </Alert>
            <Button size="lg" className="w-full" onClick={finishRecovery}>
              {t('auth:reset.enterApp')}
            </Button>
          </div>
        ) : (
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <Field>
              <Label htmlFor="new-password">{t('auth:reset.newPassword')}</Label>
              <Input
                id="new-password"
                type="password"
                required
                minLength={LIMITS.passwordMin}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <FieldDescription>{t('auth:fields.passwordHint', { count: LIMITS.passwordMin })}</FieldDescription>
            </Field>
            <Field>
              <Label htmlFor="confirm-password">{t('auth:reset.confirmPassword')}</Label>
              <Input
                id="confirm-password"
                type="password"
                required
                minLength={LIMITS.passwordMin}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </Field>
            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={busy}
              aria-label={busy ? t('auth:reset.submitBusy') : undefined}
            >
              {t('auth:reset.submit')}
            </Button>
            {/* Luôn có mặt trong DOM (kể cả khi rỗng) để trình đọc màn hình đọc chắc chắn khi lỗi
                xuất hiện; min-h giữ chỗ để form không nhảy. */}
            <FieldError className="min-h-5">{errorText}</FieldError>
          </form>
        )}
      </Card>
    </div>
  )
}

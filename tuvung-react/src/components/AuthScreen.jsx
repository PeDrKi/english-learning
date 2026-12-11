import { useEffect, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, FieldDescription, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { useAuth } from '../contexts/useAuth'
import { translateAuthError } from '../lib/authErrors'
import { LIMITS } from '../lib/limits'
import LanguageToggleButton from './LanguageToggleButton'
import ThemeToggleButton from './ThemeToggleButton'

export default function AuthScreen() {
  const { t } = useTranslation()
  const {
    signIn,
    signUp,
    requestPasswordReset,
    resendVerification,
    sessionEndReason,
    verifyLinkError,
    clearVerifyLinkError,
  } = useAuth()
  const [mode, setMode] = useState('login') // login | signup | forgot | verify (chờ bấm link xác nhận email)
  // Màn "kiểm tra hộp thư": email đang chờ xác nhận + vì sao tới đây ('signup' | 'login').
  const [pending, setPending] = useState(null)
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  // { ok: true } = đã gửi link đặt lại; { ok: false, error } = lỗi. Lưu đối tượng lỗi (không lưu
  // chuỗi đã dịch) để thông báo đổi theo khi người dùng đổi ngôn ngữ ngay trên màn này.
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  function switchMode(next) {
    setMode(next)
    setError(null)
    clearVerifyLinkError?.()
  }

  function showVerify(pendingEmail, reason) {
    setPending({ email: pendingEmail, reason })
    setPassword('')
    switchMode('verify')
  }

  const submitLabel =
    mode === 'login' ? t('auth:submit.login') : mode === 'signup' ? t('auth:submit.signup') : t('auth:submit.forgot')
  const submitBusyLabel =
    mode === 'login'
      ? t('auth:submitBusy.login')
      : mode === 'signup'
        ? t('auth:submitBusy.signup')
        : t('auth:submitBusy.forgot')
  const errorText = !error ? '' : error.ok ? t('auth:forgot.sent') : translateAuthError(error.error)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (mode === 'login') {
        await signIn(email, password)
      } else if (mode === 'signup') {
        // Máy chủ không bắt xác nhận email → đăng nhập luôn, màn này tự đóng. Có → chờ bấm link.
        const result = await signUp(email, password, displayName)
        if (result?.verificationRequired) showVerify(result.email, 'signup')
      } else if (mode === 'forgot') {
        await requestPasswordReset(email)
        setError({ ok: true })
      }
    } catch (err) {
      if (err.code === 'email_not_verified') showVerify(email.trim().toLowerCase(), 'login')
      else setError({ ok: false, error: err })
    } finally {
      setBusy(false)
    }
  }

  const form = (
    <form className="grid gap-4" onSubmit={handleSubmit}>
      {mode === 'signup' && (
        <Field>
          <Label htmlFor="auth-display-name">{t('auth:fields.displayName')}</Label>
          <Input
            id="auth-display-name"
            autoComplete="nickname"
            maxLength={LIMITS.displayName}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </Field>
      )}
      <Field>
        <Label htmlFor="auth-email">{t('auth:fields.email')}</Label>
        <Input
          id="auth-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>

      {mode !== 'forgot' && (
        <Field>
          <Label htmlFor="auth-password">{t('auth:fields.password')}</Label>
          <div className="relative">
            <Input
              id="auth-password"
              className="pr-12"
              type={showPassword ? 'text' : 'password'}
              required
              // Chỉ áp độ dài tối thiểu khi ĐĂNG KÝ: tài khoản cũ có thể có mật khẩu ngắn hơn.
              minLength={mode === 'signup' ? LIMITS.passwordMin : undefined}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {/* tabIndex=-1: Tab từ ô mật khẩu đi thẳng tới nút gửi, không dừng ở nút hiện/ẩn. */}
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute top-1/2 right-1 -translate-y-1/2 pointer-coarse:right-0"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? t('auth:fields.hidePassword') : t('auth:fields.showPassword')}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </Button>
          </div>
          {mode === 'signup' && (
            <FieldDescription>{t('auth:fields.passwordHint', { count: LIMITS.passwordMin })}</FieldDescription>
          )}
        </Field>
      )}

      {mode === 'login' && (
        <Button variant="link" size="sm" className="-my-2 justify-self-end px-0" onClick={() => switchMode('forgot')}>
          {t('auth:forgot.link')}
        </Button>
      )}

      <Button type="submit" size="lg" className="w-full" loading={busy} aria-label={busy ? submitBusyLabel : undefined}>
        {submitLabel}
      </Button>

      {mode === 'forgot' && (
        <Button variant="ghost" className="-mt-2 w-full" onClick={() => switchMode('login')}>
          {t('auth:forgot.backToLogin')}
        </Button>
      )}

      {/* Luôn có mặt trong DOM (kể cả khi rỗng): vùng role="alert" có sẵn từ trước thì trình đọc
          màn hình mới đọc chắc chắn khi nội dung đổi; min-h giữ chỗ để form không nhảy. */}
      <FieldError className={cn('min-h-5', error?.ok && 'text-success-text')}>{errorText}</FieldError>
    </form>
  )

  const heading =
    mode === 'forgot' ? (
      t('auth:forgot.title')
    ) : mode === 'verify' ? (
      t('auth:verify.title')
    ) : (
      <Trans i18nKey="auth:heading" components={{ br: <br /> }} />
    )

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
        <h1 className="mb-6 font-serif text-3xl font-semibold">{heading}</h1>

        {/* Bị máy chủ đăng xuất giữa chừng (hết phiên / tài khoản bị khoá) → nói rõ lý do. Hết phiên
            thì đăng nhập lại là về đúng trang đang dùng (địa chỉ trên thanh URL được giữ nguyên). */}
        {verifyLinkError && mode !== 'verify' && (
          <Alert variant="destructive" role="status" className="mb-5">
            <AlertDescription className="block">{translateAuthError(verifyLinkError)}</AlertDescription>
          </Alert>
        )}

        {sessionEndReason && mode !== 'forgot' && mode !== 'verify' && (
          <Alert variant={sessionEndReason === 'disabled' ? 'destructive' : 'warning'} role="status" className="mb-5">
            <AlertDescription className="block">{t(`auth:sessionEnded.${sessionEndReason}`)}</AlertDescription>
          </Alert>
        )}

        {mode === 'verify' ? (
          <VerifyEmailPanel
            pending={pending}
            resendVerification={resendVerification}
            onBack={() => switchMode('login')}
          />
        ) : mode === 'forgot' ? (
          <>
            <p className="mb-5 text-[13px] leading-normal text-muted-foreground">{t('auth:forgot.intro')}</p>
            {form}
          </>
        ) : (
          // Tabs của Radix tự lo mẫu bàn phím ARIA (mũi tên trái/phải đổi tab + chuyển focus).
          <Tabs value={mode} onValueChange={switchMode} className="gap-5">
            <TabsList className="w-full" aria-label={t('auth:tabs.label')}>
              <TabsTrigger value="login">{t('auth:tabs.login')}</TabsTrigger>
              <TabsTrigger value="signup">{t('auth:tabs.signup')}</TabsTrigger>
            </TabsList>
            {/* 2 tab dùng chung 1 form; email/mật khẩu đang gõ nằm ở state của AuthScreen nên giữ nguyên
                khi đổi tab. Mỗi tab có panel riêng để aria-controls của tab trỏ tới phần tử có thật.
                tabIndex=-1: panel đã có ô nhập focus được, không cần thêm 1 điểm dừng Tab. */}
            <TabsContent value="login" tabIndex={-1}>
              {mode === 'login' && form}
            </TabsContent>
            <TabsContent value="signup" tabIndex={-1}>
              {mode === 'signup' && form}
            </TabsContent>
          </Tabs>
        )}
        <p className="mt-6 border-t pt-4 text-[12px] leading-normal text-muted-foreground">{t('smart:login')}</p>
      </Card>
    </div>
  )
}

const RESEND_COOLDOWN_SECONDS = 60

// "Kiểm tra hộp thư": đã gửi link xác nhận, chờ người dùng bấm. Bấm link (ở tab/máy nào cũng
// được) là đăng nhập luôn. Nút gửi lại có thời gian chờ khớp giới hạn 1 email / phút của máy chủ.
function VerifyEmailPanel({ pending, resendVerification, onBack }) {
  const { t } = useTranslation()
  const [cooldown, setCooldown] = useState(pending?.reason === 'signup' ? RESEND_COOLDOWN_SECONDS : 0)
  const [status, setStatus] = useState(null) // { ok: true } | { ok: false, error }
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  async function handleResend() {
    setStatus(null)
    setBusy(true)
    try {
      await resendVerification(pending.email)
      setStatus({ ok: true })
      setCooldown(RESEND_COOLDOWN_SECONDS)
    } catch (err) {
      setStatus({ ok: false, error: err })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm leading-relaxed">
        <Trans
          i18nKey={pending?.reason === 'login' ? 'auth:verify.notVerified' : 'auth:verify.sent'}
          values={{ email: pending?.email ?? '' }}
          components={{ b: <strong className="break-all" /> }}
        />
      </p>
      <p className="text-[13px] leading-normal text-muted-foreground">{t('auth:verify.hint')}</p>
      <Button variant="outline" className="w-full" loading={busy} disabled={cooldown > 0} onClick={handleResend}>
        {cooldown > 0 ? t('auth:verify.resendIn', { count: cooldown }) : t('auth:verify.resend')}
      </Button>
      <Button variant="ghost" className="-mt-2 w-full" onClick={onBack}>
        {t('auth:verify.backToLogin')}
      </Button>
      <FieldError className={cn('min-h-5', status?.ok && 'text-success-text')}>
        {!status ? '' : status.ok ? t('auth:verify.resent') : translateAuthError(status.error)}
      </FieldError>
    </div>
  )
}

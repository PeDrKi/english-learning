import { Component } from 'react'
import { withTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'

/**
 * variant="fullscreen" — dùng ở gốc app, khi cả ứng dụng có thể đã hỏng (VD: context lỗi
 *   lúc khởi tạo). Chỉ cho "Tải lại trang" vì state đã không còn đáng tin cậy.
 * variant="inline" (mặc định) — dùng bọc quanh từng phần nhỏ (VD: 1 tab). Cho "Thử lại"
 *   để render lại ngay không cần tải lại trang, cộng với "Tải lại trang" nếu vẫn lỗi.
 *
 * resetKey: khi giá trị này đổi (VD: chuyển tab), boundary tự động thoát trạng thái lỗi —
 *   để chuyển sang tab khác luôn "sửa" được lỗi mà không cần người dùng tự bấm Thử lại.
 */
// withTranslation() (cuối file) truyền `t` qua props và tự vẽ lại khi đổi ngôn ngữ.
class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, lastResetKey: props.resetKey }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  // Khi resetKey đổi (VD: người dùng chuyển sang tab khác), tự thoát trạng thái lỗi.
  // Dùng getDerivedStateFromProps (thuần, chạy trong lúc render) thay vì setState trong
  // componentDidUpdate để tránh gây thêm 1 lượt render phụ.
  static getDerivedStateFromProps(props, state) {
    if (props.resetKey !== state.lastResetKey) {
      return { hasError: false, lastResetKey: props.resetKey }
    }
    return null
  }

  componentDidCatch(error, info) {
    console.error('Lỗi không mong muốn:', error, info?.componentStack)
  }

  handleRetry = () => {
    this.setState({ hasError: false })
  }

  handleReload = () => {
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) return this.props.children

    const { t } = this.props
    const fullscreen = this.props.variant === 'fullscreen'
    const title = this.props.title || t('shell:error.title')
    const text = this.props.text || (fullscreen ? t('shell:error.fullscreenText') : t('shell:error.inlineText'))

    const actions = (
      <>
        {!fullscreen && (
          <Button variant="outline" onClick={this.handleRetry}>
            {t('common:actions.retry')}
          </Button>
        )}
        <Button onClick={this.handleReload}>{t('shell:error.reload')}</Button>
      </>
    )

    if (fullscreen) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3.5 p-6 text-muted-foreground">
          <div className="text-4xl">😵</div>
          <div className="max-w-80 text-center text-sm">
            {title}. {text}
          </div>
          <div className="flex justify-center gap-2.5">{actions}</div>
        </div>
      )
    }

    return (
      <Empty className="border-destructive/60 bg-card border-solid">
        <EmptyHeader>
          <EmptyMedia className="bg-transparent text-4xl">😵</EmptyMedia>
          <EmptyTitle as="div">{title}</EmptyTitle>
          <EmptyDescription>{text}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>{actions}</EmptyContent>
      </Empty>
    )
  }
}

const TranslatedErrorBoundary = withTranslation()(ErrorBoundary)
export default TranslatedErrorBoundary

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useData, UNDO_WINDOW_MS } from '../contexts/useData'

export default function UndoBar() {
  const { t } = useTranslation()
  const { pendingDelete, undoDelete } = useData()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!pendingDelete) return
    const id = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(id)
  }, [pendingDelete])

  if (!pendingDelete) return null

  const { type, item, expiresAt } = pendingDelete
  const remaining = Math.max(0, expiresAt - now)
  const pct = Math.max(0, Math.min(100, (remaining / UNDO_WINDOW_MS) * 100))
  const label =
    type === 'word'
      ? t('shell:undo.wordDeleted', { word: item.word })
      : t('shell:undo.deckDeleted', { name: item.name })

  return (
    // Thanh nổi cố định, nằm NGAY TRÊN thanh điều hướng dưới đáy của điện thoại (thanh đó cao
    // ~65px + safe-area) — không được che nó, cũng không bị nó che, vì đây là thứ cần bấm kịp.
    // z-45: trên thanh điều hướng và bảng "Khác" (z-40), dưới hộp thoại (z-50).
    <div
      className="fixed bottom-[calc(78px_+_env(safe-area-inset-bottom))] left-1/2 z-45 w-max max-w-[92vw] -translate-x-1/2 animate-in overflow-hidden rounded-lg border bg-accent text-accent-foreground shadow-xl duration-200 fade-in slide-in-from-bottom-4 max-[720px]:bottom-[calc(84px_+_env(safe-area-inset-bottom))] motion-reduce:animate-none"
      role="status"
    >
      {/* Thanh đếm ngược chỉ để nhìn — ẩn với trình đọc màn hình để vùng status không bị đọc lại
          mỗi 100ms. */}
      <Progress
        value={pct}
        aria-hidden="true"
        className="h-[3px] rounded-none bg-transparent"
        indicatorClassName="rounded-none duration-100 ease-linear motion-reduce:transition-none"
      />
      <div className="flex items-center gap-2 py-1 pr-1.5 pl-4 text-sm font-semibold">
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <Button variant="ghost" className="px-3 font-bold text-gold-text hover:text-gold-text" onClick={undoDelete}>
          {t('shell:undo.action')}
        </Button>
      </div>
    </div>
  )
}

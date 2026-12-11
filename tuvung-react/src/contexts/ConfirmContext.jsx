import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ConfirmContext } from './useConfirm'

// okLabel không truyền → dùng nhãn mặc định theo ngôn ngữ lúc hiển thị.
const DEFAULTS = { okLabel: null, danger: false }

/**
 * Hộp thoại xác nhận dùng chung: `const ok = await confirmDialog(title, text, { okLabel, danger })`.
 * Dựng trên AlertDialog của shadcn/ui (Radix) — tự lo bẫy focus, Escape, trả focus về nút đã mở,
 * và KHÔNG đóng khi bấm ra ngoài (đúng chuẩn alertdialog: buộc người dùng chọn rõ ràng).
 */
export function ConfirmProvider({ children }) {
  const { t } = useTranslation()
  const [state, setState] = useState({ show: false, title: '', text: '', ...DEFAULTS })
  const resolveRef = useRef(null)
  const okRef = useRef(null)

  const confirmDialog = useCallback((title, text, options) => {
    return new Promise((resolve) => {
      resolveRef.current = resolve
      setState({ show: true, title, text, ...DEFAULTS, ...options })
    })
  }, [])

  function settle(result) {
    setState((s) => ({ ...s, show: false }))
    resolveRef.current?.(result)
    resolveRef.current = null
  }

  return (
    <ConfirmContext.Provider value={confirmDialog}>
      {children}
      <AlertDialog open={state.show} onOpenChange={(open) => !open && settle(false)}>
        <AlertDialogContent
          // Radix mặc định focus nút Huỷ. Với xác nhận thường, focus nút đồng ý để Enter là "làm tiếp"
          // như trước; với thao tác nguy hiểm (danger) giữ focus ở Huỷ để Enter theo thói quen không
          // xoá nhầm.
          onOpenAutoFocus={(e) => {
            if (state.danger) return
            e.preventDefault()
            okRef.current?.focus()
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{state.title}</AlertDialogTitle>
            <AlertDialogDescription>{state.text}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => settle(false)}>{t('common:actions.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              ref={okRef}
              variant={state.danger ? 'destructive' : 'default'}
              onClick={() => settle(true)}
            >
              {state.okLabel || t('common:actions.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmContext.Provider>
  )
}

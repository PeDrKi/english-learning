import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'
import { NAV_PREFIX, NAV_SHORTCUTS } from '../lib/shortcuts'

// Mỗi dòng: các phím (mảng = "phím này HOẶC phím kia"; chuỗi 'a>b' = "a RỒI b") + khoá mô tả.
const GROUPS = [
  {
    id: 'global',
    rows: [
      { keys: ['?'], action: 'help' },
      { keys: ['/'], action: 'search' },
      { keys: ['Esc'], action: 'closeDialog' },
    ],
  },
  {
    id: 'study',
    rows: [
      { keys: ['Space', 'Enter'], action: 'flip' },
      { keys: ['1–4'], action: 'grade' },
      { keys: ['←', '→'], action: 'gradeArrows' },
      { keys: ['H'], action: 'hard' },
      { keys: ['R'], action: 'speak' },
    ],
  },
  {
    id: 'quiz',
    rows: [
      { keys: ['1–4'], action: 'answer' },
      { keys: ['Enter', 'Space'], action: 'next' },
    ],
  },
  { id: 'spelling', rows: [{ keys: ['Enter'], action: 'spellingCheck' }] },
]

const KBD = 'h-6 min-w-6 px-1.5 text-xs text-foreground'

function Keys({ keys, joiner }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {keys.map((key, i) => (
        <Fragment key={key}>
          {i > 0 && <span className="text-xs text-muted-foreground">{joiner}</span>}
          <Kbd className={KBD}>{key}</Kbd>
        </Fragment>
      ))}
    </span>
  )
}

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <dt className="min-w-0 text-sm">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

// Bảng tra phím tắt. Nội dung lấy từ cùng bảng NAV_SHORTCUTS mà GlobalShortcuts đăng ký, nên bảng
// hiển thị không lệch với phím thật.
export default function ShortcutsDialog({ onClose, isSuperAdmin }) {
  const { t } = useTranslation()
  const navRows = NAV_SHORTCUTS.filter((s) => !s.superAdminOnly || isSuperAdmin)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('shortcuts:title')}</DialogTitle>
          <DialogDescription>{t('shortcuts:description')}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
          <div className="grid content-start gap-5">
            {GROUPS.map((group) => (
              <section key={group.id}>
                <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t(`shortcuts:groups.${group.id}`)}
                </h3>
                <dl className="divide-y">
                  {group.rows.map((row) => (
                    <Row key={row.action} label={t(`shortcuts:actions.${row.action}`)}>
                      <Keys keys={row.keys} joiner={t('shortcuts:or')} />
                    </Row>
                  ))}
                </dl>
              </section>
            ))}
          </div>
          <section>
            <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {t('shortcuts:groups.navigation')}
            </h3>
            <dl className="divide-y">
              {navRows.map((s) => (
                <Row key={s.tab} label={t(`nav:tabs.${s.tab}`)}>
                  <Keys keys={[NAV_PREFIX.toUpperCase(), s.key.toUpperCase()]} joiner={t('shortcuts:then')} />
                </Row>
              ))}
            </dl>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}

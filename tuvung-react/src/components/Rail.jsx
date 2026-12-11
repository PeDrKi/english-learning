import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  CalendarClock,
  ChartColumn,
  CirclePlus,
  CircleUser,
  Compass,
  Keyboard,
  Languages,
  Layers,
  Link2,
  ListChecks,
  LogOut,
  Menu,
  Puzzle,
  Sparkles,
  MessageCircle,
  NotebookPen,
  ShieldCheck,
  Tags,
  Users,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useData } from '../contexts/useData'
import { useDueToday } from '../hooks/useDueToday'
import { useCommunityUnread } from '../hooks/useCommunityUnread'
import { useAuth } from '../contexts/useAuth'
import { useConfirm } from '../contexts/useConfirm'
import { isSuperAdminUser } from '../lib/roles'
import LanguageToggleButton from './LanguageToggleButton'
import ThemeToggleButton from './ThemeToggleButton'
import { NAV_SHORTCUTS } from '../lib/shortcuts'

const ADMIN_TAB = { id: 'admin', Icon: ShieldCheck, labelKey: 'nav:tabs.admin', section: 'community' }

const BOTTOM_BTN = 'gap-1.5 text-sm max-[720px]:min-h-11 max-[720px]:min-w-11'

// Màn Tài khoản hiếm khi mở → tải lười, không nằm trong bundle chính.
const AccountModal = lazy(() => import('./AccountModal'))

// `primary`: 4 mục dùng hằng ngày — trên điện thoại chúng nằm ở thanh điều hướng DƯỚI ĐÁY (vừa tầm
// ngón cái khi cầm máy 1 tay); các mục còn lại gom vào bảng "Khác". Trên máy tính mọi mục vẫn
// xếp thành 1 cột như cũ (thứ tự theo mảng này, qua CSS `order`).
const TABS = [
  { id: 'study', Icon: Layers, labelKey: 'nav:tabs.study', primary: true, section: 'practice' },
  { id: 'quiz', Icon: ListChecks, labelKey: 'nav:tabs.quiz', primary: true, section: 'practice' },
  { id: 'spelling', Icon: Keyboard, labelKey: 'nav:tabs.spelling', section: 'practice' },
  { id: 'match', Icon: Puzzle, labelKey: 'nav:tabs.match', section: 'practice' },
  { id: 'ipa', Icon: Languages, labelKey: 'nav:tabs.ipa', section: 'practice' },
  { id: 'tenses', Icon: CalendarClock, labelKey: 'nav:tabs.tenses', section: 'practice' },
  { id: 'stats', Icon: ChartColumn, labelKey: 'nav:tabs.stats', section: 'practice' },
  { id: 'smart', Icon: Sparkles, labelKey: 'nav:tabs.smart', section: 'practice' },
  { id: 'list', Icon: BookOpen, labelKey: 'nav:tabs.list', primary: true, section: 'library' },
  { id: 'add', Icon: CirclePlus, labelKey: 'nav:tabs.add', primary: true, section: 'library' },
  { id: 'phrases', Icon: MessageCircle, labelKey: 'nav:tabs.phrases', section: 'library' },
  { id: 'collocations', Icon: Link2, labelKey: 'nav:tabs.collocations', section: 'library' },
  { id: 'reading', Icon: NotebookPen, labelKey: 'nav:tabs.reading', section: 'library' },
  { id: 'decks', Icon: Tags, labelKey: 'nav:tabs.decks', section: 'library' },
  { id: 'groups', Icon: Users, labelKey: 'nav:tabs.groups', section: 'community' },
  { id: 'explore', Icon: Compass, labelKey: 'nav:tabs.explore', section: 'community' },
]
// Tiêu đề nhóm mục — chỉ hiện ở thanh bên rộng của máy tính (CSS ẩn ở rail hẹp và điện thoại).
const SECTIONS = ['practice', 'library', 'community']
// Thứ tự hiển thị trên máy tính đi qua CSS `order`: tab thứ i nhận 2i + 1, tiêu đề nhóm nhận số
// chẵn ngay trước tab đầu tiên của nhóm — nên tiêu đề chen đúng chỗ dù nằm ở khối DOM khác.
const tabOrder = (tabs, tab) => tabs.indexOf(tab) * 2 + 1
const shortcutOf = (tabId) => NAV_SHORTCUTS.find((s) => s.tab === tabId)?.key.toUpperCase()

export default function Rail({ activeTab, onSelectTab, onOpenShortcuts }) {
  const { t } = useTranslation()
  const { signOut, user } = useAuth()
  // Tab Quản trị chỉ hiện với super admin (BE vẫn là nơi chặn thật — xem /admin ở tuvung-api).
  const tabs = isSuperAdminUser(user) ? [...TABS, ADMIN_TAB] : TABS
  const { pendingSyncCount } = useData()
  const dueCount = useDueToday()
  const communityUnread = useCommunityUnread({ poll: true })
  const confirmDialog = useConfirm()
  const [showAccount, setShowAccount] = useState(false)

  async function handleSignOut() {
    // Đăng xuất xoá dữ liệu lưu trên máy (kể cả kết quả học lúc mất mạng chưa kịp đồng bộ).
    const unsynced = pendingSyncCount > 0
    const ok = await confirmDialog(
      t('nav:signOutConfirm.title'),
      unsynced ? t('nav:signOutConfirm.unsyncedText', { count: pendingSyncCount }) : t('nav:signOutConfirm.text'),
      {
        okLabel: unsynced ? t('nav:signOutConfirm.confirmUnsynced') : t('nav:signOutConfirm.confirm'),
        danger: unsynced,
      },
    )
    if (ok) signOut()
  }

  // Bảng "Khác" (chỉ có trên điện thoại): mở/đóng bằng nút cuối thanh điều hướng.
  const [moreOpen, setMoreOpen] = useState(false)
  const moreBtnRef = useRef(null)
  const activeIsSecondary = tabs.some((tab) => tab.id === activeTab && !tab.primary)

  // Escape đóng bảng "Khác" và trả focus về nút đã mở nó.
  useEffect(() => {
    if (!moreOpen) return
    function onKeyDown(e) {
      if (e.key !== 'Escape') return
      setMoreOpen(false)
      moreBtnRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [moreOpen])

  function renderTab(tab) {
    const label = t(tab.labelKey)
    return (
      <button
        key={tab.id}
        type="button"
        className={`rail-tab ${activeTab === tab.id ? 'active' : ''}`}
        // Giữ đúng thứ tự của mảng TABS trên máy tính dù tab chính/phụ nằm ở 2 khối DOM khác nhau.
        style={{ order: tabOrder(tabs, tab) }}
        onClick={() => {
          setMoreOpen(false)
          onSelectTab(tab.id)
        }}
        aria-current={activeTab === tab.id ? 'page' : undefined}
        aria-label={label}
        // Máy tính: nhắc luôn phím tắt chuyển mục (G rồi chữ cái) khi rê chuột.
        title={shortcutOf(tab.id) ? `${label} (G ${shortcutOf(tab.id)})` : label}
      >
        <span className="rail-tab-icwrap">
          <tab.Icon className="ic size-5" aria-hidden="true" />
          {tab.id === 'study' && dueCount > 0 && (
            <span className="rail-badge" aria-label={t('nav:dueBadge', { count: dueCount })}>
              {dueCount > 99 ? '99+' : dueCount}
            </span>
          )}
          {tab.id === 'explore' && communityUnread > 0 && (
            <span className="rail-badge" aria-label={t('nav:communityBadge', { count: communityUnread })}>
              {communityUnread > 99 ? '99+' : communityUnread}
            </span>
          )}
        </span>
        <span className="rail-tab-label">{label}</span>
      </button>
    )
  }

  return (
    <div className="railwrap">
      {/* Nền mờ phía sau bảng "Khác" — chạm ra ngoài để đóng (bàn phím: Escape). */}
      {moreOpen && <div className="rail-backdrop" aria-hidden="true" onClick={() => setMoreOpen(false)} />}
      <nav className={`rail ${moreOpen ? 'more-open' : ''}`} aria-label={t('nav:label')}>
        <div className="rail-logo">
          <span className="rail-logo-short">TV</span>
          <span className="rail-logo-full">{t('common:appName')}</span>
        </div>
        {SECTIONS.map((section) => {
          const first = tabs.find((tab) => tab.section === section)
          return (
            first && (
              <div
                key={section}
                className="rail-section"
                style={{ order: tabOrder(tabs, first) - 1 }}
                aria-hidden="true"
              >
                {t(`nav:sections.${section}`)}
              </div>
            )
          )
        })}
        {tabs.filter((tab) => tab.primary).map(renderTab)}
        <button
          ref={moreBtnRef}
          type="button"
          className={`rail-tab rail-more-btn ${activeIsSecondary || moreOpen ? 'active' : ''}`}
          aria-expanded={moreOpen}
          aria-controls="rail-more"
          onClick={() => setMoreOpen((o) => !o)}
        >
          <span className="rail-tab-icwrap">
            <Menu className="ic size-5" aria-hidden="true" />
          </span>
          <span className="rail-tab-label">{t('nav:more')}</span>
        </button>
        <div className="rail-more" id="rail-more">
          {tabs.filter((tab) => !tab.primary).map(renderTab)}
          <div className="rail-bottom">
            <ThemeToggleButton withLabel className={BOTTOM_BTN} />
            {/* Bảng phím tắt — chỉ ở bố cục máy tính (điện thoại không có bàn phím). */}
            {onOpenShortcuts && (
              <Button
                variant="ghost"
                size="icon-sm"
                className="max-[720px]:hidden"
                aria-label={t('shortcuts:open')}
                title={`${t('shortcuts:open')} (?)`}
                aria-keyshortcuts="Shift+/"
                onClick={onOpenShortcuts}
              >
                <Keyboard aria-hidden="true" />
              </Button>
            )}
            {/* Nút gọn (icon + mã ngôn ngữ, ~58px) vừa cột rail 88px; trên điện thoại nằm cùng hàng dưới
                của bảng "Khác" với vùng chạm tối thiểu 44px. */}
            <LanguageToggleButton className="max-[720px]:min-h-11 max-[720px]:min-w-11" />
            {/* min 44px ở bố cục điện thoại kể cả khi trình duyệt không báo pointer: coarse. */}
            <Button
              variant="ghost"
              size="sm"
              className={BOTTOM_BTN}
              aria-label={t('nav:account')}
              title={user?.display_name ? `${t('nav:account')}: ${user.display_name}` : t('nav:account')}
              onClick={() => {
                setMoreOpen(false)
                setShowAccount(true)
              }}
            >
              <CircleUser aria-hidden="true" />
              {/* Đã đặt tên hiển thị → hiện tên (cắt bớt nếu dài) thay chữ "Tài khoản". */}
              <span className="rail-bottom-label">
                <span className="inline-block max-w-36 truncate align-bottom">
                  {user?.display_name || t('nav:account')}
                </span>
              </span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={BOTTOM_BTN}
              aria-label={t('nav:signOut')}
              title={t('nav:signOut')}
              onClick={handleSignOut}
            >
              <LogOut aria-hidden="true" />
              <span className="rail-bottom-label">{t('nav:signOut')}</span>
            </Button>
          </div>
        </div>
      </nav>
      {showAccount && (
        <Suspense fallback={null}>
          <AccountModal onClose={() => setShowAccount(false)} />
        </Suspense>
      )}
    </div>
  )
}

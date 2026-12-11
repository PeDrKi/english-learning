import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from './contexts/useAuth'
import { DataProvider } from './contexts/DataContext'
import { useData } from './contexts/useData'
import { GroupsProvider } from './contexts/GroupsContext'
import { PhrasesProvider } from './contexts/PhrasesContext'
import { CollocationsProvider } from './contexts/CollocationsContext'
import { useConfirm } from './contexts/useConfirm'
import { useTabRoute } from './hooks/useTabRoute'
import AuthScreen from './components/AuthScreen'
import ResetPasswordScreen from './components/ResetPasswordScreen'
import LoadingScreen from './components/LoadingScreen'
import AppShellSkeleton from './components/AppShellSkeleton'
import ErrorBoundary from './components/ErrorBoundary'
import PanelLoading from './components/PanelLoading'
import GlobalShortcuts from './components/GlobalShortcuts'
import Rail from './components/Rail'
import StudyPanel from './components/StudyPanel'
import QuizPanel from './components/QuizPanel'
import SpellingPanel from './components/SpellingPanel'
import WordListPanel from './components/WordListPanel'
import AddWordPanel from './components/AddWordPanel'
import OnboardingCard from './components/OnboardingCard'
import UndoBar from './components/UndoBar'
import OfflineBanner from './components/OfflineBanner'
import SmartScheduleNotice from './components/SmartScheduleNotice'
import { MOTION } from './lib/motion'
import { isSuperAdminUser } from './lib/roles'
import { NOT_FOUND } from './lib/routes'
import { ForbiddenPage, LoadErrorPage, NotFoundPage } from './components/ErrorPages'

// 6 tab ít dùng hơn (Thống kê, IPA, 12 Thì, Câu giao tiếp, Chủ đề — kéo theo BackupCard/
// papaparse cho tính năng sao lưu CSV vốn hiếm khi bấm tới, và Nhóm) được tải kiểu lazy: mã JS
// của chúng chỉ tải về khi người dùng THỰC SỰ mở tab đó, thay vì nằm sẵn trong bundle chính
// ngay từ lần vào app đầu tiên (lúc đó gần như chắc chắn đang ở tab Học — tab mặc định). Các
// tab còn lại (Học/Quiz/Chính tả/Danh sách từ/Thêm từ) là luồng dùng chính, giữ nguyên import
// thường (không lazy) để không có độ trễ tải phụ khi chuyển qua lại.
const StatsPanel = lazy(() => import('./components/StatsPanel'))
const IPAPanel = lazy(() => import('./components/IPAPanel'))
const TensesPanel = lazy(() => import('./components/TensesPanel'))
const PhrasesPanel = lazy(() => import('./components/PhrasesPanel'))
const CollocationsPanel = lazy(() => import('./components/CollocationsPanel'))
const ExplorePanel = lazy(() => import('./components/ExplorePanel'))
const ReadingPanel = lazy(() => import('./components/ReadingPanel'))
const DecksPanel = lazy(() => import('./components/DecksPanel'))
const GroupsPanel = lazy(() => import('./components/GroupsPanel'))
const AdminPanel = lazy(() => import('./components/AdminPanel'))
const ShortcutsDialog = lazy(() => import('./components/ShortcutsDialog'))
const SmartSchedulePage = lazy(() => import('./components/SmartSchedulePage'))
const MatchPanel = lazy(() => import('./components/MatchPanel'))

export default function App() {
  const { user, loading, recoveryMode } = useAuth()

  if (loading) return <LoadingScreen />
  if (recoveryMode) return <ResetPasswordScreen />
  if (!user) return <AuthScreen />

  return (
    <DataProvider>
      <GroupsProvider>
        <PhrasesProvider>
          <CollocationsProvider>
            <AppShell />
          </CollocationsProvider>
        </PhrasesProvider>
      </GroupsProvider>
    </DataProvider>
  )
}

function AppShell() {
  const { t } = useTranslation()
  const { loaded, loadError, isEmpty, refreshAll } = useData()
  const confirmDialog = useConfirm()
  // Tab gắn với đường dẫn — xem src/hooks/useTabRoute.js (nút Back phải quay lại tab trước,
  // không phải thoát app).
  const [activeTab, setActiveTab] = useTabRoute()
  const [editingWord, setEditingWord] = useState(null)
  // AddWordPanel báo lên đây khi form/dán-hàng-loạt có nội dung chưa lưu, để hỏi xác nhận
  // trước khi rời tab "Thêm từ" — tránh mất trắng nội dung đang gõ dở nếu lỡ chạm nhầm tab khác.
  const [addPanelDirty, setAddPanelDirty] = useState(false)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const { user, signOut } = useAuth()
  const isSuperAdmin = isSuperAdminUser(user)

  async function handleSelectTab(tab) {
    if (tab === activeTab) return
    if (activeTab === 'add' && addPanelDirty) {
      const ok = await confirmDialog(t('shell:leaveDraft.title'), t('shell:leaveDraft.text'), {
        okLabel: t('shell:leaveDraft.confirm'),
      })
      if (!ok) return
    }
    if (tab !== 'add') setEditingWord(null)
    setActiveTab(tab)
  }

  function handleEditWord(word) {
    setEditingWord(word)
    setActiveTab('add')
  }

  // Đã biết chắc bố cục sắp hiện ra là app shell (user đã đăng nhập xong) — dùng khung xương
  // mô phỏng đúng layout thay vì spinner giữa màn hình trống, để lúc dữ liệu tải xong nội dung
  // thật "lấp đầy" khung có sẵn thay vì thay thế đột ngột toàn bộ màn hình.
  if (!loaded) return <AppShellSkeleton />
  if (loadError) return <LoadErrorPage error={loadError} onRetry={refreshAll} onSignOut={signOut} />

  return (
    <div id="app-screen">
      <div className="shell">
        {/* Rail nằm ngoài error boundary của tab — nếu 1 tab lỗi, vẫn bấm sang tab khác được bình thường. */}
        <Rail activeTab={activeTab} onSelectTab={handleSelectTab} onOpenShortcuts={() => setShowShortcuts(true)} />
        <main className="main">
          <OfflineBanner />
          {/* key đổi theo tab → khối này dựng lại và chạy hiệu ứng hiện dần mỗi lần chuyển tab. */}
          <div className={`@container/main ${MOTION.enter}`} key={activeTab}>
            <ErrorBoundary resetKey={activeTab} title={t('shell:error.panelTitle')} text={t('shell:error.inlineText')}>
              {activeTab === NOT_FOUND ? (
                <NotFoundPage onSelectTab={handleSelectTab} isSuperAdmin={isSuperAdmin} />
              ) : activeTab === 'admin' && !isSuperAdmin ? (
                // Có trang nhưng không đủ quyền: báo rõ thay vì hiện trang Quản trị toàn lỗi 403.
                <ForbiddenPage onSelectTab={handleSelectTab} />
              ) : isEmpty && activeTab === 'study' ? (
                <OnboardingCard onNavigate={handleSelectTab} />
              ) : (
                <>
                  {activeTab === 'study' && <StudyPanel onSelectTab={handleSelectTab} onEditWord={handleEditWord} />}
                  {activeTab === 'quiz' && <QuizPanel onSelectTab={handleSelectTab} />}
                  {activeTab === 'spelling' && <SpellingPanel onSelectTab={handleSelectTab} />}
                  {activeTab === 'match' && (
                    <Suspense fallback={<PanelLoading />}>
                      <MatchPanel onSelectTab={handleSelectTab} />
                    </Suspense>
                  )}
                  {activeTab === 'stats' && (
                    <Suspense fallback={<PanelLoading />}>
                      <StatsPanel onSelectTab={handleSelectTab} />
                    </Suspense>
                  )}
                  {activeTab === 'ipa' && (
                    <Suspense fallback={<PanelLoading />}>
                      <IPAPanel onSelectTab={handleSelectTab} />
                    </Suspense>
                  )}
                  {activeTab === 'smart' && (
                    <Suspense fallback={<PanelLoading />}>
                      <SmartSchedulePage />
                    </Suspense>
                  )}
                  {activeTab === 'tenses' && (
                    <Suspense fallback={<PanelLoading />}>
                      <TensesPanel />
                    </Suspense>
                  )}
                  {activeTab === 'list' && <WordListPanel onEditWord={handleEditWord} onSelectTab={handleSelectTab} />}
                  {activeTab === 'add' && (
                    <AddWordPanel
                      editingWord={editingWord}
                      onDoneEditing={() => setEditingWord(null)}
                      onDirtyChange={setAddPanelDirty}
                    />
                  )}
                  {activeTab === 'phrases' && (
                    <Suspense fallback={<PanelLoading />}>
                      <PhrasesPanel />
                    </Suspense>
                  )}
                  {activeTab === 'collocations' && (
                    <Suspense fallback={<PanelLoading />}>
                      <CollocationsPanel />
                    </Suspense>
                  )}
                  {activeTab === 'explore' && (
                    <Suspense fallback={<PanelLoading />}>
                      <ExplorePanel />
                    </Suspense>
                  )}
                  {activeTab === 'reading' && (
                    <Suspense fallback={<PanelLoading />}>
                      <ReadingPanel />
                    </Suspense>
                  )}
                  {activeTab === 'decks' && (
                    <Suspense fallback={<PanelLoading />}>
                      <DecksPanel />
                    </Suspense>
                  )}
                  {activeTab === 'groups' && (
                    <Suspense fallback={<PanelLoading />}>
                      <GroupsPanel />
                    </Suspense>
                  )}
                  {activeTab === 'admin' && (
                    <Suspense fallback={<PanelLoading />}>
                      <AdminPanel />
                    </Suspense>
                  )}
                </>
              )}
            </ErrorBoundary>
          </div>
        </main>
      </div>
      <UndoBar />
      {/* Giới thiệu "lịch ôn thông minh" — 1 lần cho mỗi tài khoản, tới khi bấm Đã hiểu / Tìm hiểu thêm. */}
      <SmartScheduleNotice onLearnMore={() => handleSelectTab('smart')} />
      {/* Phím tắt toàn app (bản máy tính): g rồi chữ cái để chuyển mục, ? mở bảng phím tắt, / tìm kiếm. */}
      <GlobalShortcuts
        onSelectTab={handleSelectTab}
        onOpenHelp={() => setShowShortcuts(true)}
        isSuperAdmin={isSuperAdmin}
      />
      {showShortcuts && (
        <Suspense fallback={null}>
          <ShortcutsDialog onClose={() => setShowShortcuts(false)} isSuperAdmin={isSuperAdmin} />
        </Suspense>
      )}
    </div>
  )
}

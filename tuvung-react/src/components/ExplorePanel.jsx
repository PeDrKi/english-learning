import { cn } from '@/lib/utils'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import * as communityApi from '../api/communityApi'
import { useData } from '../contexts/useData'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { formatPublisher } from '../lib/publicName'
import { HOVER_ROW, MOTION } from '../lib/motion'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import PanelLoading from './PanelLoading'
import CommentsThread from './CommentsThread'
import ReportDialog from './ReportDialog'
import MySuggestions from './MySuggestions'
import CommunityNotifications from './CommunityNotifications'
import ReviewQueue from './ReviewQueue'
import SuggestionDialog from './SuggestionDialog'
import ExploreReadings from './ExploreReadings'

const SEARCH_DELAY_MS = 300

// Trang "Khám phá" — chủ đề từ vựng người khác chia sẻ công khai. Màn tự chứa (gọi thẳng
// api/communityApi, state cục bộ) như AccountModal/AdminPanel: dữ liệu này không màn nào khác dùng.
// Lưu vào thư viện / sao chép xong thì tải lại DataContext để chủ đề + từ hiện ở các màn học.
// Mở thẳng 1 bài đọc cộng đồng qua /explore?reading=<id> hoặc /explore?rcollection=<id> (thông báo, Web Push).
function readingFromUrl() {
  const params = new URLSearchParams(window.location.search)
  if (params.get('rcollection')) {
    return { type: 'collection', id: params.get('rcollection'), page: params.get('page') ?? undefined }
  }
  if (params.get('reading')) return { type: 'reading', id: params.get('reading') }
  return null
}

export default function ExplorePanel() {
  const { t } = useTranslation()
  const [openReading, setOpenReading] = useState(readingFromUrl)
  // Hai phần của Khám phá: chủ đề từ vựng (như trước) và bài đọc (migration 033).
  const [section, setSection] = useState(() => (readingFromUrl() ? 'readings' : 'decks'))
  const [query, setQuery] = useState('')
  const [decks, setDecks] = useState(null) // null = đang tải lần đầu
  // Mở thẳng 1 chủ đề qua /explore?deck=<id> (VD từ nút "Chờ duyệt" ở trang Chủ đề).
  const [openId, setOpenId] = useState(() => new URLSearchParams(window.location.search).get('deck'))

  const load = useCallback(async (q) => {
    const { data, error } = await communityApi.listPublicDecks(q)
    setDecks(error ? [] : data)
  }, [])

  // Tìm khi gõ, chờ người dùng ngừng gõ một chút để không gọi API cho từng ký tự.
  useEffect(() => {
    const timer = setTimeout(() => load(query), query ? SEARCH_DELAY_MS : 0)
    return () => clearTimeout(timer)
  }, [query, load])

  function changeReading(next) {
    setOpenReading(next)
    if (!next && window.location.search) window.history.replaceState(window.history.state, '', window.location.pathname)
  }
  function openReadingFromNotification(type, id, page) {
    setSection('readings')
    setOpenReading({ type, id, page })
  }

  if (openId) {
    const closeDeck = () => {
      setOpenId(null)
      if (window.location.search) window.history.replaceState(window.history.state, '', window.location.pathname)
      load(query) // số người lưu / trạng thái đã lưu có thể vừa đổi
    }
    return <PublicDeckView deckId={openId} onBack={closeDeck} />
  }

  const tabs = (
    <Tabs value={section} onValueChange={setSection}>
      <TabsList className="mb-4 w-full max-w-[360px]">
        <TabsTrigger value="decks">{t('community:readings.decksTab')}</TabsTrigger>
        <TabsTrigger value="readings">{t('community:readings.tab')}</TabsTrigger>
      </TabsList>
    </Tabs>
  )

  if (section === 'readings') {
    return (
      <>
        <PageHeader title={t('community:explore.title')} description={t('community:explore.description')} />
        {!openReading && tabs}
        {!openReading && <CommunityNotifications onOpenDeck={setOpenId} onOpenReading={openReadingFromNotification} />}
        <ExploreReadings open={openReading} onOpenChange={changeReading} />
      </>
    )
  }

  return (
    <>
      <PageHeader title={t('community:explore.title')} description={t('community:explore.description')} />
      {tabs}
      <Input
        type="search"
        className="mb-4 @3xl/main:max-w-[420px]"
        placeholder={t('community:explore.searchPlaceholder')}
        aria-label={t('community:explore.searchLabel')}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <CommunityNotifications onOpenDeck={setOpenId} onOpenReading={openReadingFromNotification} />
      <MySuggestions />
      {decks === null ? (
        <PanelLoading />
      ) : decks.length === 0 ? (
        <EmptyState
          icon="🌏"
          title={query ? t('community:explore.noMatch') : t('community:explore.empty')}
          sub={t('community:explore.emptySub')}
        />
      ) : (
        <ul className={cn('grid gap-2 @4xl/main:grid-cols-2', MOTION.stagger)}>
          {decks.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                className={cn('grid w-full gap-1 rounded-lg border bg-secondary/50 p-3 text-left', HOVER_ROW)}
                onClick={() => setOpenId(d.id)}
              >
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  <span className="size-3 shrink-0 rounded-full" style={{ background: d.color }} />
                  <span className="min-w-0 break-words">{d.name}</span>
                  {d.mine && <Badge variant="outline">{t('community:mine')}</Badge>}
                  {d.followed && <Badge variant="success">{t('community:saved')}</Badge>}
                </span>
                {d.description && <span className="text-sm break-words text-muted-foreground">{d.description}</span>}
                <span className="text-[13px] text-muted-foreground">
                  {formatPublisher(t, d)} · {t('decks:row.wordCount', { count: d.word_count })} ·{' '}
                  {t('community:followerCount', { count: d.follower_count })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function PublicDeckView({ deckId, onBack }) {
  const { t } = useTranslation()
  const { refreshAll } = useData()
  const toast = useToast()
  const [deck, setDeck] = useState(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [openWordId, setOpenWordId] = useState(null) // từ đang mở luồng nhận xét
  const [suggesting, setSuggesting] = useState(null) // { kind, word } đang mở form đề xuất
  const [reporting, setReporting] = useState(false)
  // Số nhận xét theo từ (từ máy chủ, cập nhật khi người dùng gửi/xoá) — hiện trên nút "💬 N".
  const [commentCounts, setCommentCounts] = useState({})
  const setCount = useCallback((key) => (n) => setCommentCounts((prev) => ({ ...prev, [key]: n })), [])

  const apply = useCallback(({ data, error }) => {
    if (error) setFailed(true)
    else setDeck(data)
  }, [])
  const load = useCallback(() => communityApi.getPublicDeck(deckId).then(apply), [deckId, apply])

  useEffect(() => {
    let alive = true // mở chủ đề khác trước khi kết quả cũ về → bỏ kết quả cũ
    communityApi.getPublicDeck(deckId).then((res) => alive && apply(res))
    return () => {
      alive = false
    }
  }, [deckId, apply])

  async function act(call, successKey) {
    setBusy(true)
    try {
      const { data, error } = await call()
      if (error) {
        toast(t('community:actionFailed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      toast(t(successKey, { name: deck.name, count: data?.words_copied ?? 0 }), 'success')
      await Promise.all([refreshAll(), load()])
    } finally {
      setBusy(false)
    }
  }

  const back = (
    <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={onBack}>
      <ChevronLeft aria-hidden="true" />
      {t('community:explore.back')}
    </Button>
  )
  if (failed) {
    return (
      <>
        {back}
        <EmptyState icon="🔒" title={t('community:explore.unavailable')} sub={t('community:explore.unavailableSub')} />
      </>
    )
  }
  if (!deck) return <PanelLoading />

  return (
    <>
      {back}
      <PageHeader title={deck.name} description={deck.description || undefined} actionsBelow>
        {!deck.mine &&
          (deck.followed ? (
            <Button
              variant="outline"
              loading={busy}
              onClick={() => act(() => communityApi.unfollowDeck(deck.id), 'community:toast.unfollowed')}
            >
              {t('community:unfollow')}
            </Button>
          ) : (
            deck.is_public && (
              <Button
                loading={busy}
                onClick={() => act(() => communityApi.followDeck(deck.id), 'community:toast.followed')}
              >
                {t('community:follow')}
              </Button>
            )
          ))}
        {!deck.mine && (
          <Button variant="ghost" className="text-muted-foreground" onClick={() => setReporting(true)}>
            {t('community:report.button')}
          </Button>
        )}
        {!deck.mine && deck.is_public && (
          <Button variant="outline" onClick={() => setSuggesting({ kind: 'add', word: null })}>
            {t('community:suggest.addButton')}
          </Button>
        )}
        {!deck.mine && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => act(() => communityApi.copyDeck(deck.id), 'community:toast.copied')}
          >
            {t('community:copy')}
          </Button>
        )}
      </PageHeader>
      <p className="mb-2 text-[13px] text-muted-foreground">
        {deck.mine ? t('community:mine') : formatPublisher(t, deck)} ·{' '}
        {t('decks:row.wordCount', { count: deck.word_count })} ·{' '}
        {t('community:followerCount', { count: deck.follower_count })}
      </p>
      {!deck.mine && <p className="mb-4 text-[13px] text-muted-foreground">{t('community:explore.followVsCopy')}</p>}

      {deck.mine && (
        <section className="mb-5 grid gap-3" aria-labelledby="review-title">
          <h2 id="review-title" className="font-serif text-lg font-semibold">
            {t('community:review.title')}
          </h2>
          <ReviewQueue deckId={deck.id} onChanged={() => Promise.all([refreshAll(), load()])} />
        </section>
      )}

      {deck.words.length === 0 ? (
        <EmptyState icon="📭" title={t('community:explore.noWords')} />
      ) : (
        <Card className="gap-0 p-0">
          <ul className="divide-y">
            {deck.words.map((w) => (
              <li key={w.id} className="grid gap-0.5 px-4 py-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span lang="en" className="font-serif text-base font-semibold break-words">
                    {w.word}
                  </span>
                  {w.ipa && <span className="font-mono text-xs text-muted-foreground">{w.ipa}</span>}
                </div>
                <div className="text-sm break-words text-muted-foreground">{w.meaning}</div>
                {w.meaning_en && (
                  <div lang="en" className="text-sm break-words text-muted-foreground italic">
                    {w.meaning_en}
                  </div>
                )}
                {w.example && (
                  <div lang="en" className="text-[13px] break-words italic">
                    "{w.example}"
                  </div>
                )}
                <div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-2 text-muted-foreground"
                    aria-expanded={openWordId === w.id}
                    onClick={() => setOpenWordId(openWordId === w.id ? null : w.id)}
                  >
                    {t('community:comments.wordButton', { count: commentCounts[w.id] ?? w.comment_count ?? 0 })}
                  </Button>
                  {!deck.mine && deck.is_public && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground"
                        onClick={() => setSuggesting({ kind: 'edit', word: w })}
                      >
                        {t('community:suggest.editButton')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground"
                        onClick={() => setSuggesting({ kind: 'delete', word: w })}
                      >
                        {t('community:suggest.deleteButton')}
                      </Button>
                    </>
                  )}
                </div>
                {openWordId === w.id && (
                  <CommentsThread deckId={deck.id} wordId={w.id} onCountChange={setCount(w.id)} />
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section className="mt-6 grid gap-3" aria-labelledby="deck-comments-title">
        <h2 id="deck-comments-title" className="font-serif text-lg font-semibold">
          {t('community:comments.deckTitle', { count: commentCounts.deck ?? deck.comment_count ?? 0 })}
        </h2>
        <CommentsThread deckId={deck.id} onCountChange={setCount('deck')} />
      </section>

      {reporting && <ReportDialog targetType="deck" targetId={deck.id} onClose={() => setReporting(false)} />}
      {suggesting && (
        <SuggestionDialog
          deckId={deck.id}
          kind={suggesting.kind}
          word={suggesting.word}
          onClose={() => setSuggesting(null)}
        />
      )}
    </>
  )
}

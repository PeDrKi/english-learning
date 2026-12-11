import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ChevronLeft, Flag, Pencil, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { cn } from '@/lib/utils'
import * as readingCommunityApi from '../api/readingCommunityApi'
import { useData } from '../contexts/useData'
import { usePhrases } from '../contexts/usePhrases'
import { useToast } from '../contexts/useToast'
import { apiErrorMessage } from '../lib/apiErrors'
import { HOVER_ROW, MOTION } from '../lib/motion'
import { formatPublisher } from '../lib/publicName'
import { highlightSegments, readingLabel, splitParagraphs } from '../lib/readingNotes'
import CommentsThread from './CommentsThread'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import PanelLoading from './PanelLoading'
import ReadingReviewQueue, { MyReadingSuggestions } from './ReadingReviewQueue'
import ReadingSuggestDialog from './ReadingSuggestDialog'
import ReportDialog from './ReportDialog'

const SEARCH_DELAY_MS = 300
const NOTE_MARK = {
  word: 'bg-sky-200/80 dark:bg-sky-400/30',
  grammar: 'bg-violet-200/80 dark:bg-violet-400/30',
  phrase: 'bg-emerald-200/80 dark:bg-emerald-400/30',
}

/**
 * Khám phá → tab "Bài đọc": bộ bài đọc và bài lẻ người khác chia sẻ. `open` = { type, id, page? } mở thẳng một
 * mục (link /explore?reading=… hoặc thông báo; `page` = id trang trong bộ); `onOpenChange` để trang cha đồng bộ.
 */
export default function ExploreReadings({ open, onOpenChange }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [savedOnly, setSavedOnly] = useState(false)
  const [items, setItems] = useState(null)

  const load = useCallback(async (q, saved) => {
    const { data, error } = await readingCommunityApi.listPublicReadings({ q, saved })
    setItems(error ? [] : data)
  }, [])

  useEffect(() => {
    if (open) return
    const timer = setTimeout(() => load(query, savedOnly), query ? SEARCH_DELAY_MS : 0)
    return () => clearTimeout(timer)
  }, [query, savedOnly, load, open])

  if (open) {
    return (
      <PublicReadingView
        key={`${open.type}:${open.id}`}
        type={open.type}
        id={open.id}
        initialPage={open.page}
        onBack={() => onOpenChange(null)}
        onOpen={(type, id) => onOpenChange({ type, id })}
      />
    )
  }

  return (
    <>
      <MyReadingSuggestions
        onOpen={(s) =>
          onOpenChange(
            s.collection_id
              ? { type: 'collection', id: s.collection_id, page: s.reading_id }
              : { type: 'reading', id: s.reading_id },
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input
          type="search"
          className="min-w-0 flex-1 @3xl/main:max-w-[420px]"
          placeholder={t('community:readings.searchPlaceholder')}
          aria-label={t('community:readings.searchLabel')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="flex gap-1" role="group">
          {[false, true].map((saved) => (
            <Button
              key={String(saved)}
              size="sm"
              variant={savedOnly === saved ? 'default' : 'outline'}
              aria-pressed={savedOnly === saved}
              onClick={() => setSavedOnly(saved)}
            >
              {t(saved ? 'community:readings.saved' : 'community:readings.all')}
            </Button>
          ))}
        </div>
      </div>
      {items === null ? (
        <PanelLoading />
      ) : items.length === 0 ? (
        <EmptyState
          icon="📖"
          title={
            savedOnly
              ? t('community:readings.emptySaved')
              : query
                ? t('community:readings.noMatch')
                : t('community:readings.empty')
          }
          sub={t('community:readings.emptySub')}
        />
      ) : (
        <ul className={cn('grid gap-2 @4xl/main:grid-cols-2', MOTION.stagger)}>
          {items.map((x) => (
            <li key={`${x.type}:${x.id}`}>
              <button
                type="button"
                className={cn('grid w-full gap-1 rounded-lg border bg-secondary/50 p-3 text-left', HOVER_ROW)}
                onClick={() => onOpenChange({ type: x.type, id: x.id })}
              >
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  <Badge variant="outline" className="font-normal">
                    {t(
                      x.type === 'collection' ? 'community:readings.typeCollection' : 'community:readings.typeReading',
                    )}
                  </Badge>
                  <span className="min-w-0 break-words">
                    {x.title?.trim() || readingLabel({ content: x.description }, t('community:readings.untitled'))}
                  </span>
                  {x.mine && <Badge variant="outline">{t('community:readings.mine')}</Badge>}
                  {x.followed && <Badge variant="success">{t('community:saved')}</Badge>}
                </span>
                {x.type === 'collection' && x.description && (
                  <span className="line-clamp-2 text-sm break-words text-muted-foreground">{x.description}</span>
                )}
                <span className="text-[13px] text-muted-foreground">
                  {formatPublisher(t, x)}
                  {x.type === 'collection' && (
                    <> · {t('community:readings.pages', { count: x.reading_count })}</>
                  )} · {t('community:readings.notes', { count: x.note_count })} ·{' '}
                  {t('community:followerCount', { count: x.follower_count })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

// ---------------------------------------------------------------- Xem chỉ đọc
function PublicReadingView({ type, id, initialPage, onBack, onOpen }) {
  const { t } = useTranslation()
  const toast = useToast()
  const { upsertDeckLocal } = useData()
  const [item, setItem] = useState(null)
  const [failed, setFailed] = useState(false)
  const [pageIndex, setPageIndex] = useState(0)
  const [busy, setBusy] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [suggesting, setSuggesting] = useState(null) // null | props cho ReadingSuggestDialog

  useEffect(() => {
    let alive = true
    readingCommunityApi.getPublic(type, id).then(({ data, error }) => {
      if (!alive) return
      if (error) {
        setFailed(true)
        return
      }
      setItem(data)
      // Mở thẳng một trang trong bộ (thông báo đề xuất / link có &page=).
      const at = initialPage && type === 'collection' ? data.readings.findIndex((r) => r.id === initialPage) : -1
      if (at > 0) setPageIndex(at)
    })
    return () => {
      alive = false
    }
  }, [type, id, initialPage])

  // Sau khi duyệt đề xuất: tải lại để thấy ghi chú / bản dịch / nguyên văn mới.
  async function reload() {
    const { data, error } = await readingCommunityApi.getPublic(type, id)
    if (!error) setItem(data)
  }

  if (failed) {
    return (
      <>
        <BackButton onBack={onBack} />
        <EmptyState
          icon="📖"
          title={t('community:readings.unavailable')}
          sub={t('community:readings.unavailableSub')}
        />
      </>
    )
  }
  if (!item) return <PanelLoading />

  const isCollection = type === 'collection'
  const pages = isCollection ? item.readings : [item]
  const page = pages[Math.min(pageIndex, pages.length - 1)]
  const title = isCollection ? item.name : item.title?.trim() || readingLabel(item, t('community:readings.untitled'))

  async function act(call, done) {
    if (busy) return
    setBusy(true)
    try {
      const { data, error } = await call()
      if (error) toast(t('community:readings.failed', { message: apiErrorMessage(error) }), 'error')
      else done(data)
    } finally {
      setBusy(false)
    }
  }
  const toggleFollow = () =>
    act(
      () => (item.followed ? readingCommunityApi.unfollow(type, id) : readingCommunityApi.follow(type, id)),
      (data) => {
        setItem((prev) => ({
          ...prev,
          followed: data.followed,
          follower_count: (prev.follower_count || 0) + (data.followed ? 1 : -1),
        }))
        toast(t(data.followed ? 'community:readings.followed' : 'community:readings.unfollowed'), 'success')
      },
    )
  const copy = () =>
    act(
      () => readingCommunityApi.copy(type, id),
      (data) => {
        if (data.deck) upsertDeckLocal?.(data.deck)
        toast(
          isCollection
            ? t('community:readings.copiedCollection', { name: item.name, count: data.readings_copied })
            : t('community:readings.copiedReading'),
          'success',
        )
      },
    )

  return (
    <>
      <BackButton onBack={onBack} />
      <PageHeader title={title} description={isCollection ? item.description || undefined : undefined} actionsBelow>
        {!item.mine && (
          <>
            <Button variant={item.followed ? 'outline' : 'default'} onClick={toggleFollow} disabled={busy}>
              {t(item.followed ? 'community:readings.unfollow' : 'community:readings.follow')}
            </Button>
            <Button variant="outline" onClick={copy} disabled={busy}>
              {t('community:readings.copy')}
            </Button>
            <Button variant="ghost" onClick={() => setReporting(true)}>
              <Flag aria-hidden="true" />
              {t('community:readings.report')}
            </Button>
          </>
        )}
      </PageHeader>
      <p className="mb-1 text-[13px] text-muted-foreground">
        {formatPublisher(t, item)} · {t('community:followerCount', { count: item.follower_count || 0 })}
      </p>
      {!item.mine && <p className="mb-3 text-[12px] text-muted-foreground">{t('community:readings.followVsCopy')}</p>}
      {!isCollection && item.collection && (
        <p className="mb-3 text-sm">
          {t('community:readings.inCollection', { name: item.collection.name })} ·{' '}
          <button
            type="button"
            className="text-primary underline"
            onClick={() => onOpen('collection', item.collection.id)}
          >
            {t('community:readings.openCollection')}
          </button>
        </p>
      )}

      {isCollection && pages.length > 1 && (
        <div className="mb-3 max-w-md">
          <Label htmlFor="public-reading-page" className="mb-1 text-xs text-muted-foreground">
            {t('community:readings.pageLabel')}
          </Label>
          <NativeSelect
            id="public-reading-page"
            className="w-full"
            value={String(pageIndex)}
            onChange={(e) => setPageIndex(Number(e.target.value))}
          >
            {pages.map((p, i) => (
              <NativeSelectOption key={p.id} value={String(i)}>
                {t('community:readings.pageOption', {
                  n: i + 1,
                  title: readingLabel(p, t('community:readings.untitled')),
                })}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      )}

      {page && item.mine && <ReadingReviewQueue key={page.id} readingId={page.id} onChanged={reload} />}

      {page ? (
        <PublicPage
          page={page}
          onSuggest={
            item.mine
              ? null
              : (opts) => setSuggesting({ ...opts, readingId: page.id, collectionId: isCollection ? id : null })
          }
        />
      ) : (
        <p className="text-sm text-muted-foreground">{t('community:readings.noNotes')}</p>
      )}

      {/* Nhận xét: bộ → về cả bộ + về trang đang xem; bài lẻ → 1 luồng. */}
      <div className="mt-6 grid gap-5 @4xl/main:grid-cols-2">
        {isCollection && page && (
          <CommentsBlock
            title={t('community:readings.commentsPage')}
            source={{
              key: `c:${id}:${page.id}`,
              list: () => readingCommunityApi.listComments('collection', id, page.id),
              add: (body) => readingCommunityApi.addComment('collection', id, body, page.id),
              remove: readingCommunityApi.deleteComment,
              reportType: 'reading_comment',
              label: t('community:readings.commentsPage'),
            }}
          />
        )}
        <CommentsBlock
          title={isCollection ? t('community:readings.commentsCollection') : t('community:readings.commentsReading')}
          source={{
            key: `${type}:${id}`,
            list: () => readingCommunityApi.listComments(type, id),
            add: (body) => readingCommunityApi.addComment(type, id, body),
            remove: readingCommunityApi.deleteComment,
            reportType: 'reading_comment',
            label: isCollection ? t('community:readings.commentsCollection') : t('community:readings.commentsReading'),
          }}
        />
      </div>

      {suggesting && <ReadingSuggestDialog {...suggesting} onClose={() => setSuggesting(null)} />}
      {reporting && (
        <ReportDialog
          targetType={isCollection ? 'reading_collection' : 'reading'}
          targetId={id}
          onClose={() => setReporting(false)}
        />
      )}
    </>
  )
}

function BackButton({ onBack }) {
  const { t } = useTranslation()
  return (
    <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={onBack}>
      <ChevronLeft aria-hidden="true" />
      {t('community:explore.back')}
    </Button>
  )
}

function CommentsBlock({ title, source }) {
  return (
    <Card className="gap-3">
      <h2 className="text-base font-semibold">{title}</h2>
      <CommentsThread source={source} />
    </Card>
  )
}

// Một trang: văn bản có tô ghi chú + bản dịch (nếu người chia sẻ cho xem) + danh sách ghi chú.
// onSuggest(opts): mở hộp đề xuất sửa (null = bài của mình, không đề xuất).
function PublicPage({ page, onSuggest }) {
  const { t } = useTranslation()
  const isShort = page.kind === 'short'
  const paragraphs = useMemo(
    () => (isShort ? (page.content.trim() ? [{ start: 0, text: page.content }] : []) : splitParagraphs(page.content)),
    [isShort, page.content],
  )
  const hiddenText = page.content_shared === false
  // Bản dịch theo thứ tự đoạn — khoá theo vị trí đoạn trong bài (cố định).
  const translationsOnly = hiddenText
    ? page.translations.map((text, n) => ({ key: `para-${n}`, n, text })).filter((x) => x.text?.trim())
    : []
  return (
    <div className="grid items-start gap-4 @4xl/main:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card className="gap-4">
        {hiddenText && (
          <p className="rounded-md border border-dashed px-3 py-2 text-[13px] text-muted-foreground">
            {t('community:readings.contentHidden')}
          </p>
        )}
        {hiddenText &&
          page.translations_shared &&
          translationsOnly.map((x) => (
            <div key={x.key} className="grid gap-1">
              <p className="rounded-md bg-muted/40 px-3 py-2 text-[15px] leading-relaxed">
                <span className="sr-only">{t('community:readings.translation')}: </span>
                {x.text}
              </p>
              {onSuggest && (
                <SuggestLinks
                  onTranslation={() => onSuggest({ kind: 'translation', paragraph: x.n, currentTranslation: x.text })}
                />
              )}
            </div>
          ))}
        {paragraphs.map((p, i) => (
          <div key={p.start} className="grid gap-1.5">
            <p className="font-serif text-[17px] leading-[1.8] whitespace-pre-wrap break-words">
              {highlightSegments(p.text, page.notes).map((seg) =>
                seg.note ? (
                  <mark key={seg.start} className={cn('rounded-sm px-0.5 text-inherit', NOTE_MARK[seg.note.type])}>
                    {seg.text}
                  </mark>
                ) : (
                  <span key={seg.start}>{seg.text}</span>
                ),
              )}
            </p>
            {page.translations_shared && page.translations[i]?.trim() && (
              <p className="rounded-md bg-muted/40 px-3 py-2 text-[15px] leading-relaxed">
                <span className="sr-only">{t('community:readings.translation')}: </span>
                {page.translations[i]}
              </p>
            )}
            {onSuggest && (
              <SuggestLinks
                onTranslation={() =>
                  onSuggest({
                    kind: 'translation',
                    paragraph: i,
                    paragraphText: p.text,
                    currentTranslation: page.translations_shared ? (page.translations[i] ?? '') : '',
                  })
                }
                onTypo={() => onSuggest({ kind: 'typo', paragraph: i, paragraphText: p.text })}
              />
            )}
          </div>
        ))}
        {!page.translations_shared && (
          <p className="text-[12px] text-muted-foreground">{t('community:readings.noTranslations')}</p>
        )}
      </Card>
      <Card className="gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold">
            {t('community:readings.notesTitle', { count: page.notes.length })}
          </h2>
          {onSuggest && (
            <Button size="sm" variant="outline" className="ml-auto" onClick={() => onSuggest({ kind: 'add_note' })}>
              <Plus className="size-4" aria-hidden="true" />
              {t('community:readingSuggest.addNote')}
            </Button>
          )}
        </div>
        {page.notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('community:readings.noNotes')}</p>
        ) : (
          <ul className="grid gap-2">
            {page.notes.map((n) => (
              <PublicNote
                key={n.id}
                note={n}
                onSuggestEdit={onSuggest ? () => onSuggest({ kind: 'edit_note', note: n }) : null}
              />
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

// Một ghi chú của người khác: lưu thẳng vào Sổ từ / Câu giao tiếp của MÌNH (có sẵn cùng chữ thì báo).
function PublicNote({ note, onSuggestEdit }) {
  const { t } = useTranslation()
  const { words, addWord } = useData()
  const { phrases = [], createPhrase } = usePhrases()
  const [busy, setBusy] = useState(null)
  const key = note.text.trim().toLowerCase()
  const inLibrary = words.some((w) => w.word.trim().toLowerCase() === key)
  const inPhrases = phrases.some((p) => p.phrase?.trim().toLowerCase() === key)
  const meaning = (note.meaning || '').trim()

  async function save(target) {
    setBusy(target)
    try {
      if (target === 'word') await addWord({ word: note.text.trim(), meaning, example: note.example || '' })
      else
        await createPhrase({
          phrase: note.text.trim(),
          meaning,
          example: note.example || '',
          usage_context: note.explanation || '',
        })
    } finally {
      setBusy(null)
    }
  }

  return (
    <li className="grid gap-1 rounded-lg border bg-background p-2.5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold break-words">{note.text}</span>
        <Badge variant="outline" className="font-normal">
          {t(`reading:types.${note.type}`)}
        </Badge>
      </div>
      {meaning && <div className="break-words">{meaning}</div>}
      {note.explanation && <div className="break-words text-muted-foreground">{note.explanation}</div>}
      {note.example && <div className="font-serif break-words text-muted-foreground italic">“{note.example}”</div>}
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {onSuggestEdit && (
          <Button size="sm" variant="ghost" className="mr-auto" onClick={onSuggestEdit}>
            <Pencil className="size-3.5" aria-hidden="true" />
            {t('community:readingSuggest.editNote')}
          </Button>
        )}
        {inLibrary ? (
          <span className="inline-flex items-center gap-1 text-xs text-success-text">
            <Check className="size-3.5" aria-hidden="true" />
            {t('community:readings.inLibrary')}
          </span>
        ) : (
          <Button
            size="sm"
            variant="outline"
            loading={busy === 'word'}
            disabled={!!busy || !meaning}
            title={meaning ? undefined : t('community:readings.needMeaning')}
            onClick={() => save('word')}
          >
            <Plus className="size-4" aria-hidden="true" />
            {t('community:readings.saveWord')}
          </Button>
        )}
        {inPhrases ? (
          <span className="inline-flex items-center gap-1 text-xs text-success-text">
            <Check className="size-3.5" aria-hidden="true" />
            {t('community:readings.inPhrases')}
          </span>
        ) : (
          <Button
            size="sm"
            variant="outline"
            loading={busy === 'phrase'}
            disabled={!!busy || !meaning}
            title={meaning ? undefined : t('community:readings.needMeaning')}
            onClick={() => save('phrase')}
          >
            <Plus className="size-4" aria-hidden="true" />
            {t('community:readings.savePhrase')}
          </Button>
        )}
      </div>
    </li>
  )
}

// Liên kết nhỏ dưới mỗi đoạn: đề xuất bản dịch / sửa chính tả (chỉ khi được xem nguyên văn).
function SuggestLinks({ onTranslation, onTypo }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap gap-x-3 text-[12px]">
      <button
        type="button"
        className="text-muted-foreground hover:text-primary hover:underline"
        onClick={onTranslation}
      >
        {t('community:readingSuggest.translationLink')}
      </button>
      {onTypo && (
        <button type="button" className="text-muted-foreground hover:text-primary hover:underline" onClick={onTypo}>
          {t('community:readingSuggest.typoLink')}
        </button>
      )}
    </div>
  )
}

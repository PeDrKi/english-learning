import { cn } from '@/lib/utils'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { useData } from '../contexts/useData'
import { usePhrases } from '../contexts/usePhrases'
import { useConfirm } from '../contexts/useConfirm'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import PhraseStudy from './PhraseStudy'
import { duePhraseIds } from '../lib/phraseQueue'
import { LIMITS } from '../lib/limits'
import { HOVER_ROW, MOTION } from '../lib/motion'
import DeckFilterOptions from './DeckFilterOptions'
import { deckIdsForFilter } from '../lib/chapters'

const PAGE_SIZE = 20
const FORMALITY_OPTIONS = [
  { id: 'formal', labelKey: 'phrases:formality.formal' },
  { id: 'informal', labelKey: 'phrases:formality.informal' },
  { id: 'neutral', labelKey: 'phrases:formality.neutral' },
]
// Màu huy hiệu theo mức độ: trang trọng = vàng, thân mật = xanh, trung tính = viền nhạt.
const FORMALITY_BADGE = { formal: 'warning', informal: 'success' }
const formalityLabelKey = (id) => FORMALITY_OPTIONS.find((f) => f.id === id)?.labelKey

// Tab "Câu giao tiếp" — sổ tay cụm từ/câu cửa miệng cá nhân, ĐỘC LẬP với Học (SRS)/Quiz/Chính
// tả (dùng `usePhrases()`, không phải `useData()`) — xem PhrasesContext.jsx. Vẫn tái dùng
// `decks` từ `useData()` để phân loại theo chủ đề, đúng quyết định "phân loại theo chủ đề" mà
// không cần dựng riêng 1 khái niệm "chủ đề của câu giao tiếp" mới.
export default function PhrasesPanel() {
  const { t } = useTranslation()
  const { decks, chapters } = useData()
  const { phrases, createPhrase, editPhrase, removePhrase } = usePhrases()
  const confirmDialog = useConfirm()
  const [search, setSearch] = useState('')
  const [deckFilter, setDeckFilter] = useState('all')
  const [formalityFilter, setFormalityFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [studying, setStudying] = useState(false) // đang ở chế độ ôn câu (xem PhraseStudy)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null) // câu đang sửa, hoặc null = đang thêm mới

  const deckNameById = useMemo(() => new Map(decks.map((d) => [d.id, d.name])), [decks])

  const filtered = useMemo(() => {
    let list = phrases.slice()
    const deckIds = deckIdsForFilter(deckFilter, decks)
    if (deckIds) list = list.filter((p) => deckIds.has(p.deck_id))
    if (formalityFilter !== 'all') list = list.filter((p) => p.formality === formalityFilter)
    const q = search.toLowerCase().trim()
    if (q) {
      list = list.filter(
        (p) =>
          p.phrase.toLowerCase().includes(q) ||
          p.meaning.toLowerCase().includes(q) ||
          (p.usage_context || '').toLowerCase().includes(q),
      )
    }
    return list
  }, [phrases, decks, deckFilter, formalityFilter, search])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const filterKey = `${search}\u0000${deckFilter}\u0000${formalityFilter}`
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey)
    setPage(1)
  }
  const currentPage = Math.min(page, pageCount)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function openAdd() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(p) {
    setEditing(p)
    setFormOpen(true)
  }

  async function handleDelete(p) {
    const ok = await confirmDialog(
      t('phrases:confirmDelete.title', { phrase: p.phrase }),
      t('phrases:confirmDelete.text'),
      { okLabel: t('common:actions.delete'), danger: true },
    )
    if (ok) removePhrase(p.id)
  }

  async function handleSubmit(fields) {
    const ok = editing ? await editPhrase(editing.id, fields) : await createPhrase(fields)
    if (ok) setFormOpen(false)
  }

  // Số câu đang đến hạn ôn — hiện ngay trên nút để người dùng biết có việc để làm.
  const dueNow = duePhraseIds(phrases).length

  if (studying) {
    return (
      <>
        <PageHeader title={t('phrases:study.title')} description={t('phrases:study.description')} />
        <PhraseStudy onBack={() => setStudying(false)} />
      </>
    )
  }

  return (
    <>
      <PageHeader title={t('phrases:title')} description={t('phrases:description')} actionsBelow>
        {phrases.length > 0 && (
          <Button variant="secondary" onClick={() => setStudying(true)}>
            {dueNow > 0 ? t('phrases:study.startDue', { count: dueNow }) : t('phrases:study.start')}
          </Button>
        )}
        <Button onClick={openAdd}>{t('phrases:add')}</Button>
      </PageHeader>

      {phrases.length === 0 ? (
        // Không cần actionLabel riêng — nút "+ Thêm câu" đã có sẵn ngay trên đầu trang (cùng lý
        // do EmptyState của DecksPanel/GroupsPanel không có nút riêng: nơi tạo mới đã hiện sẵn).
        <EmptyState icon="💬" title={t('phrases:empty.title')} sub={t('phrases:empty.sub')} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2.5">
            <Input
              type="search"
              className="min-w-40 flex-1 basis-full sm:basis-0 @3xl/main:max-w-[380px] @3xl/main:flex-none @3xl/main:basis-[380px]"
              placeholder={t('phrases:filter.searchPlaceholder')}
              aria-label={t('phrases:filter.searchLabel')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <NativeSelect
              wrapperClassName="w-auto min-w-[150px] flex-1 sm:flex-none"
              aria-label={t('phrases:filter.byDeck')}
              value={deckFilter}
              onChange={(e) => setDeckFilter(e.target.value)}
            >
              <NativeSelectOption value="all">{t('phrases:filter.allDecks')}</NativeSelectOption>
              <DeckFilterOptions decks={decks} chapters={chapters} />
            </NativeSelect>
            <NativeSelect
              wrapperClassName="w-auto min-w-[150px] flex-1 sm:flex-none"
              aria-label={t('phrases:filter.byFormality')}
              value={formalityFilter}
              onChange={(e) => setFormalityFilter(e.target.value)}
            >
              <NativeSelectOption value="all">{t('phrases:filter.allFormalities')}</NativeSelectOption>
              {FORMALITY_OPTIONS.map((f) => (
                <NativeSelectOption key={f.id} value={f.id}>
                  {t(f.labelKey)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon="🔍"
              title={t('phrases:noMatch.title')}
              sub={t('phrases:noMatch.sub')}
              actionLabel={t('phrases:noMatch.action')}
              onAction={() => {
                setSearch('')
                setDeckFilter('all')
                setFormalityFilter('all')
              }}
            />
          ) : (
            <>
              <ul className={cn('grid gap-2 @5xl/main:grid-cols-2', MOTION.stagger)}>
                {pageItems.map((p) => (
                  <li
                    className={cn('flex items-start gap-2 rounded-lg border bg-secondary/50 p-3', HOVER_ROW)}
                    key={p.id}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className="min-w-0 font-serif text-base font-semibold break-words">{p.phrase}</span>
                        <Badge
                          variant={FORMALITY_BADGE[p.formality] || 'outline'}
                          className={FORMALITY_BADGE[p.formality] ? undefined : 'text-muted-foreground'}
                        >
                          {formalityLabelKey(p.formality) ? t(formalityLabelKey(p.formality)) : p.formality}
                        </Badge>
                        {p.deck_id && deckNameById.get(p.deck_id) && (
                          <Badge variant="secondary" className="max-w-full justify-start border-border">
                            <span className="truncate">{deckNameById.get(p.deck_id)}</span>
                          </Badge>
                        )}
                      </div>
                      <div className="text-sm break-words text-muted-foreground">{p.meaning}</div>
                      {p.usage_context && (
                        <div className="mt-1.5 text-[13px] leading-normal break-words text-muted-foreground">
                          📌 {p.usage_context}
                        </div>
                      )}
                      {p.example && (
                        <div className="mt-1 text-[13px] leading-normal break-words italic">"{p.example}"</div>
                      )}
                    </div>
                    {/* Màn hẹp: 2 nút xếp dọc để nhường bề ngang cho nội dung câu. */}
                    <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        title={t('common:actions.edit')}
                        aria-label={t('phrases:row.editLabel', { phrase: p.phrase })}
                        onClick={() => openEdit(p)}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost-destructive"
                        title={t('common:actions.delete')}
                        aria-label={t('phrases:row.deleteLabel', { phrase: p.phrase })}
                        onClick={() => handleDelete(p)}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>

              {pageCount > 1 && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                    aria-label={t('words:pagination.previous')}
                  >
                    <ChevronLeft aria-hidden="true" />
                    {t('words:pagination.previousShort')}
                  </Button>
                  <span className="px-1.5 text-[13px] whitespace-nowrap text-muted-foreground">
                    {t('phrases:pageInfo', { page: currentPage, pages: pageCount, count: filtered.length })}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage === pageCount}
                    onClick={() => setPage(currentPage + 1)}
                    aria-label={t('words:pagination.next')}
                  >
                    {t('words:pagination.nextShort')}
                    <ChevronRight aria-hidden="true" />
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {formOpen && (
        <PhraseFormModal phrase={editing} decks={decks} onClose={() => setFormOpen(false)} onSubmit={handleSubmit} />
      )}
    </>
  )
}

function PhraseFormModal({ phrase, decks, onClose, onSubmit }) {
  const { t } = useTranslation()
  const isEditing = !!phrase
  const [phraseText, setPhraseText] = useState(phrase?.phrase || '')
  const [meaning, setMeaning] = useState(phrase?.meaning || '')
  const [usageContext, setUsageContext] = useState(phrase?.usage_context || '')
  const [example, setExample] = useState(phrase?.example || '')
  const [formality, setFormality] = useState(phrase?.formality || 'neutral')
  const [deckId, setDeckId] = useState(phrase?.deck_id || '')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!phraseText.trim() || !meaning.trim() || saving) return
    setSaving(true)
    try {
      await onSubmit({
        phrase: phraseText.trim(),
        meaning: meaning.trim(),
        usage_context: usageContext.trim(),
        example: example.trim(),
        formality,
        deck_id: deckId || null,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {/* Hộp thoại chỉ có tiêu đề, không có đoạn mô tả — báo rõ cho Radix để không cảnh báo thiếu Description. */}
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{isEditing ? t('phrases:form.titleEdit') : t('phrases:form.titleAdd')}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={handleSubmit}>
          <Field>
            <Label htmlFor="phrase-input">{t('phrases:form.phrase')}</Label>
            <Input
              id="phrase-input"
              maxLength={LIMITS.phrase}
              type="text"
              required
              placeholder={t('phrases:form.phrasePlaceholder')}
              value={phraseText}
              onChange={(e) => setPhraseText(e.target.value)}
            />
          </Field>
          <Field>
            <Label htmlFor="phrase-meaning-input">{t('phrases:form.meaning')}</Label>
            <Input
              id="phrase-meaning-input"
              maxLength={LIMITS.phraseMeaning}
              type="text"
              required
              placeholder={t('phrases:form.meaningPlaceholder')}
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
            />
          </Field>
          <Field>
            <Label htmlFor="phrase-usage-input">{t('phrases:form.usage')}</Label>
            <Textarea
              id="phrase-usage-input"
              className="min-h-16"
              maxLength={LIMITS.usageContext}
              rows={2}
              placeholder={t('phrases:form.usagePlaceholder')}
              value={usageContext}
              onChange={(e) => setUsageContext(e.target.value)}
            />
          </Field>
          <Field>
            <Label htmlFor="phrase-example-input">{t('phrases:form.example')}</Label>
            <Input
              id="phrase-example-input"
              maxLength={LIMITS.phraseExample}
              type="text"
              placeholder={t('phrases:form.examplePlaceholder')}
              value={example}
              onChange={(e) => setExample(e.target.value)}
            />
          </Field>
          <Field>
            {/* Không dùng <Label>: đây là nhãn của cả nhóm nút (aria-labelledby), không gắn với 1 ô nhập nào. */}
            <span id="phrase-formality-label" className="text-sm leading-none font-medium">
              {t('phrases:form.formality')}
            </span>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="phrase-formality-label">
              {FORMALITY_OPTIONS.map((f) => (
                <Button
                  key={f.id}
                  variant={formality === f.id ? 'default' : 'outline'}
                  className="flex-1"
                  aria-pressed={formality === f.id}
                  onClick={() => setFormality(f.id)}
                >
                  {t(f.labelKey)}
                </Button>
              ))}
            </div>
          </Field>
          <Field>
            <Label htmlFor="phrase-deck-select">{t('phrases:form.deck')}</Label>
            <NativeSelect id="phrase-deck-select" value={deckId} onChange={(e) => setDeckId(e.target.value)}>
              <NativeSelectOption value="">{t('phrases:form.noDeck')}</NativeSelectOption>
              {decks
                .filter((d) => !d.followed)
                .map((d) => (
                  <NativeSelectOption key={d.id} value={d.id}>
                    {d.name}
                  </NativeSelectOption>
                ))}
            </NativeSelect>
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit" loading={saving} disabled={!phraseText.trim() || !meaning.trim()}>
              {t('common:actions.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

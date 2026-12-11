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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useData } from '../contexts/useData'
import { useGroups } from '../contexts/useGroups'
import { useCollocations } from '../contexts/useCollocations'
import { useConfirm } from '../contexts/useConfirm'
import { useToast } from '../contexts/useToast'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import CollocationPractice from './CollocationPractice'
import DeckFilterOptions from './DeckFilterOptions'
import DeckOptions from './DeckOptions'
import { deckIdsForFilter } from '../lib/chapters'
import {
  answerInMistakes,
  defaultPattern,
  formatMistakes,
  KINDS,
  matchesSearch,
  NOTATION,
  toPayload,
  wrongForm,
} from '../lib/collocations'
import { LIMITS } from '../lib/limits'
import { HOVER_ROW, MOTION } from '../lib/motion'
import { duePhraseIds } from '../lib/phraseQueue'
import { canManageWord } from '../lib/permissions'

const PAGE_SIZE = 20

// Trang "Collocations" — 6 loại collocation + mẫu động từ (KINDS ở lib/collocations); người học tự nhập. Dữ liệu
// ở CollocationsContext; chia sẻ trong nhóm như từ vựng nên nút sửa/xoá dùng đúng luật của từ
// (canManageWord: trưởng nhóm quản lý mục trong chủ đề nhóm, còn lại chỉ chủ sở hữu).
export default function CollocationsPanel() {
  const { t } = useTranslation()
  const { decks, chapters } = useData()
  const { roleByGroupId, isSystemAdmin } = useGroups()
  const { collocations, createCollocation, editCollocation, removeCollocation } = useCollocations()
  const confirmDialog = useConfirm()
  const [kind, setKind] = useState(KINDS[0])
  const [search, setSearch] = useState('')
  const [deckFilter, setDeckFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [practicing, setPracticing] = useState(false)

  const deckById = useMemo(() => new Map(decks.map((d) => [d.id, d])), [decks])
  const countByKind = useMemo(() => {
    const counts = Object.fromEntries(KINDS.map((k) => [k, 0]))
    collocations.forEach((c) => (counts[c.kind] = (counts[c.kind] || 0) + 1))
    return counts
  }, [collocations])

  const filtered = useMemo(() => {
    const deckIds = deckIdsForFilter(deckFilter, decks)
    return collocations.filter(
      (c) => c.kind === kind && (!deckIds || deckIds.has(c.deck_id)) && matchesSearch(c, search),
    )
  }, [collocations, decks, kind, deckFilter, search])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const filterKey = `${kind}\u0000${search}\u0000${deckFilter}`
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey)
    setPage(1)
  }
  const currentPage = Math.min(page, pageCount)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const canManage = (c) => canManageWord(c, deckById, { roleByGroupId, isSystemAdmin })

  function openAdd() {
    setEditing(null)
    setFormOpen(true)
  }

  async function handleDelete(c) {
    const ok = await confirmDialog(
      t('collocations:confirmDelete.title', { pattern: c.pattern }),
      t('collocations:confirmDelete.text'),
      { okLabel: t('common:actions.delete'), danger: true },
    )
    if (ok) removeCollocation(c.id)
  }

  async function handleSubmit(payload) {
    const ok = editing ? await editCollocation(editing.id, payload) : await createCollocation(payload)
    if (!ok) return
    setFormOpen(false)
    if (!editing) setKind(payload.kind) // thêm xong thì đứng ở đúng tab chứa mục vừa thêm
  }

  // Số mục đến hạn ôn của tab đang xem — hiện ngay trên nút Luyện tập.
  const dueNow = useMemo(() => duePhraseIds(collocations.filter((c) => c.kind === kind)).length, [collocations, kind])

  if (practicing) {
    return (
      <>
        <PageHeader
          title={t('collocations:practice.title', { kind: t(`collocations:kinds.${kind}`) })}
          description={t('collocations:practice.description')}
        />
        <CollocationPractice kind={kind} onBack={() => setPracticing(false)} />
      </>
    )
  }

  return (
    <>
      <PageHeader title={t('collocations:title')} description={t('collocations:description')} actionsBelow>
        {countByKind[kind] > 0 && (
          <Button variant="secondary" onClick={() => setPracticing(true)}>
            {dueNow > 0 ? t('collocations:practice.startDue', { count: dueNow }) : t('collocations:practice.start')}
          </Button>
        )}
        <Button onClick={openAdd}>{t('collocations:add')}</Button>
      </PageHeader>

      <Tabs value={kind} onValueChange={setKind}>
        <TabsList className="mb-4 h-auto w-full justify-start overflow-x-auto">
          {KINDS.map((k) => (
            <TabsTrigger key={k} value={k}>
              {t(`collocations:kinds.${k}`)}
              <span className="ml-1 tabular-nums opacity-75">({countByKind[k] || 0})</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {countByKind[kind] === 0 ? (
        <EmptyState
          icon="🔗"
          title={t('collocations:empty.title', { kind: t(`collocations:kinds.${kind}`) })}
          sub={t('collocations:empty.sub', { examples: t(`collocations:examples.${kind}`) })}
          actionLabel={t('collocations:add')}
          onAction={openAdd}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2.5">
            <Input
              type="search"
              className="min-w-40 flex-1 basis-full sm:basis-0 @3xl/main:max-w-[380px] @3xl/main:flex-none @3xl/main:basis-[380px]"
              placeholder={t('collocations:filter.searchPlaceholder')}
              aria-label={t('collocations:filter.searchLabel')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <NativeSelect
              wrapperClassName="w-auto min-w-[150px] flex-1 sm:flex-none"
              aria-label={t('collocations:filter.byDeck')}
              value={deckFilter}
              onChange={(e) => setDeckFilter(e.target.value)}
            >
              <NativeSelectOption value="all">{t('collocations:filter.allDecks')}</NativeSelectOption>
              <DeckFilterOptions decks={decks} chapters={chapters} />
            </NativeSelect>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon="🔍"
              title={t('collocations:noMatch.title')}
              sub={t('collocations:noMatch.sub')}
              actionLabel={t('collocations:noMatch.action')}
              onAction={() => {
                setSearch('')
                setDeckFilter('all')
              }}
            />
          ) : (
            <>
              <ul className={cn('grid gap-2 @5xl/main:grid-cols-2', MOTION.stagger)}>
                {pageItems.map((c) => (
                  <CollocationRow
                    key={c.id}
                    item={c}
                    deckName={deckById.get(c.deck_id)?.name}
                    canManage={canManage(c)}
                    onEdit={() => {
                      setEditing(c)
                      setFormOpen(true)
                    }}
                    onDelete={() => handleDelete(c)}
                  />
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
                    {t('collocations:pageInfo', { page: currentPage, pages: pageCount, count: filtered.length })}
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
        <CollocationFormModal
          item={editing}
          initialKind={kind}
          onClose={() => setFormOpen(false)}
          onSubmit={handleSubmit}
        />
      )}
    </>
  )
}

function CollocationRow({ item: c, deckName, canManage, onEdit, onDelete }) {
  const { t } = useTranslation()
  return (
    <li className={cn('flex items-start gap-2 rounded-lg border bg-secondary/50 p-3', HOVER_ROW)}>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span lang="en" className="min-w-0 font-serif text-base font-semibold break-words">
            {c.pattern}
          </span>
          {deckName && (
            <Badge variant="secondary" className="max-w-full justify-start border-border">
              <span className="truncate">{deckName}</span>
            </Badge>
          )}
        </div>
        <div className="text-sm break-words text-muted-foreground">{c.meaning}</div>
        {c.usage_context && (
          <div className="mt-1.5 text-[13px] leading-normal break-words text-muted-foreground">
            📌 {c.usage_context}
          </div>
        )}
        {c.example && (
          <div lang="en" className="mt-1 text-[13px] leading-normal break-words italic">
            "{c.example}"
          </div>
        )}
        {c.mistakes?.length > 0 && (
          <div className="mt-1 text-[13px] leading-normal break-words text-destructive">
            {t('collocations:row.avoid')}{' '}
            <span lang="en">{c.mistakes.map((m) => `✗ ${wrongForm(c, m)}`).join(' · ')}</span>
          </div>
        )}
      </div>
      {canManage && (
        <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
          <Button
            size="icon-sm"
            variant="ghost"
            title={t('common:actions.edit')}
            aria-label={t('collocations:row.editLabel', { pattern: c.pattern })}
            onClick={onEdit}
          >
            <Pencil aria-hidden="true" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost-destructive"
            title={t('common:actions.delete')}
            aria-label={t('collocations:row.deleteLabel', { pattern: c.pattern })}
            onClick={onDelete}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      )}
    </li>
  )
}

const emptyForm = (kind) => ({
  kind,
  headword: '',
  answer: '',
  pattern: '',
  pattern_group: '',
  mistakes: '',
  meaning: '',
  usage_context: '',
  example: '',
  deck_id: '',
})

function CollocationFormModal({ item, initialKind, onClose, onSubmit }) {
  const { t } = useTranslation()
  const { decks, chapters } = useData()
  const { groups } = useGroups()
  const toast = useToast()
  const isEditing = !!item
  const [form, setForm] = useState(() =>
    item
      ? {
          kind: item.kind,
          headword: item.headword,
          answer: item.answer,
          pattern: item.pattern,
          pattern_group: item.pattern_group || '',
          mistakes: formatMistakes(item.mistakes),
          meaning: item.meaning,
          usage_context: item.usage_context || '',
          example: item.example || '',
          deck_id: item.deck_id || '',
        }
      : emptyForm(initialKind),
  )
  const [saving, setSaving] = useState(false)
  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const ready = form.headword.trim() && form.answer.trim() && form.meaning.trim()

  async function handleSubmit(e) {
    e.preventDefault()
    if (!ready || saving) return
    const payload = toPayload(form)
    if (answerInMistakes(payload.answer, payload.mistakes)) {
      toast(t('collocations:form.answerInMistakes'), 'error')
      return
    }
    setSaving(true)
    try {
      await onSubmit(payload)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? t('collocations:form.titleEdit') : t('collocations:form.titleAdd')}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={handleSubmit}>
          <Field>
            <Label htmlFor="colloc-kind">{t('collocations:form.kind')}</Label>
            <NativeSelect id="colloc-kind" value={form.kind} onChange={setField('kind')}>
              {KINDS.map((k) => (
                <NativeSelectOption key={k} value={k}>
                  {t(`collocations:kinds.${k}`)} — {t(`collocations:formulas.${k}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <Label htmlFor="colloc-headword">{t(`collocations:form.hints.${form.kind}.headwordLabel`)}</Label>
              <Input
                id="colloc-headword"
                lang="en"
                required
                maxLength={LIMITS.collocationHeadword}
                autoComplete="off"
                placeholder={t(`collocations:form.hints.${form.kind}.headword`)}
                value={form.headword}
                onChange={setField('headword')}
              />
            </Field>
            <Field>
              <Label htmlFor="colloc-answer">{t(`collocations:form.hints.${form.kind}.answerLabel`)}</Label>
              <Input
                id="colloc-answer"
                lang="en"
                required
                maxLength={LIMITS.collocationAnswer}
                autoComplete="off"
                placeholder={t(`collocations:form.hints.${form.kind}.answer`)}
                value={form.answer}
                onChange={setField('answer')}
              />
            </Field>
          </div>
          <Field>
            <Label htmlFor="colloc-pattern">{t('collocations:form.pattern')}</Label>
            <Input
              id="colloc-pattern"
              lang="en"
              maxLength={LIMITS.collocationPattern}
              autoComplete="off"
              placeholder={
                defaultPattern(form.headword, form.answer, form.kind) ||
                t(`collocations:form.hints.${form.kind}.pattern`)
              }
              value={form.pattern}
              onChange={setField('pattern')}
            />
            <p className="text-[12px] text-muted-foreground">
              {t('collocations:form.patternHint', { notation: NOTATION.join(', ') })}
            </p>
          </Field>
          <Field>
            <Label htmlFor="colloc-meaning">{t('collocations:form.meaning')}</Label>
            <Input
              id="colloc-meaning"
              required
              maxLength={LIMITS.phraseMeaning}
              placeholder={t(`collocations:form.hints.${form.kind}.meaning`)}
              value={form.meaning}
              onChange={setField('meaning')}
            />
          </Field>
          <Field>
            <Label htmlFor="colloc-usage">{t('collocations:form.usage')}</Label>
            <Textarea
              id="colloc-usage"
              className="min-h-16"
              rows={2}
              maxLength={LIMITS.usageContext}
              placeholder={t('collocations:form.usagePlaceholder')}
              value={form.usage_context}
              onChange={setField('usage_context')}
            />
          </Field>
          <Field>
            <Label htmlFor="colloc-example">{t('collocations:form.example')}</Label>
            <Input
              id="colloc-example"
              lang="en"
              maxLength={LIMITS.phraseExample}
              placeholder={t(`collocations:form.hints.${form.kind}.example`)}
              value={form.example}
              onChange={setField('example')}
            />
          </Field>
          <Field>
            <Label htmlFor="colloc-mistakes">{t('collocations:form.mistakes')}</Label>
            <Input
              id="colloc-mistakes"
              lang="en"
              autoComplete="off"
              placeholder={t(`collocations:form.hints.${form.kind}.mistakes`)}
              value={form.mistakes}
              onChange={setField('mistakes')}
            />
            <p className="text-[12px] text-muted-foreground">{t('collocations:form.mistakesHint')}</p>
          </Field>
          <Field>
            <Label htmlFor="colloc-deck">{t('collocations:form.deck')}</Label>
            <NativeSelect id="colloc-deck" value={form.deck_id} onChange={setField('deck_id')}>
              <DeckOptions decks={decks} chapters={chapters} groups={groups} />
            </NativeSelect>
            <p className="text-[12px] text-muted-foreground">{t('collocations:form.deckHint')}</p>
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit" loading={saving} disabled={!ready}>
              {t('common:actions.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

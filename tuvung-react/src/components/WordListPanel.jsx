import { startTransition, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Flag,
  Lock,
  Pencil,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { cn } from '@/lib/utils'
import { useData } from '../contexts/useData'
import { useGroups } from '../contexts/useGroups'
import { useConfirm } from '../contexts/useConfirm'
import { useDeckById } from '../hooks/useDeckById'
import { useAllTags } from '../hooks/useAllTags'
import { hasTag, toggleTag, HARD_TAG } from '../lib/tags'
import { formatPos } from '../lib/partsOfSpeech'
import { canManageWord } from '../lib/permissions'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import DeckFilterOptions from './DeckFilterOptions'
import { deckIdsForFilter } from '../lib/chapters'
import { LEARNED_STUDY_COUNT } from '../lib/stats'
import {
  ADDED_FILTERS,
  DEFAULT_SORT,
  MISSING_FILTERS,
  SORTS,
  STATUS_FILTERS,
  matchesAdded,
  matchesMissing,
  matchesPos,
  matchesStatus,
  sortWords,
  usedPos,
} from '../lib/wordFilters'
import { HOVER_ROW, MOTION } from '../lib/motion'

const PAGE_SIZE = 20

// Cách sắp xếp và việc mở bảng bộ lọc được nhớ trên máy này; các bộ lọc thì không, để lần sau mở
// lại luôn thấy đủ từ.
const SORT_KEY = 'tuvung-word-sort'
const FILTERS_OPEN_KEY = 'tuvung-word-filters-open'

function readStored(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Trình duyệt chặn lưu (chế độ riêng tư…) — chỉ mất phần ghi nhớ.
  }
}

const NO_FILTERS = { status: 'all', pos: 'all', added: 'all', missing: 'all', tag: 'all' }

// Một ô chọn trong bảng bộ lọc, có nhãn hiện rõ phía trên.
function FilterSelect({ id, label, value, onChange, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </NativeSelect>
    </div>
  )
}

// Ô tìm kiếm tự giữ chữ đang gõ, còn việc lọc danh sách chạy trong startTransition.
//
// Đo trên Chromium, CPU chậm 4 lần, 5000 từ (Event Timing — từ lúc nhấn phím tới khung hình kế
// tiếp): khi chữ gõ là state của cả màn, MỖI phím gõ phải lọc 5000 từ và dựng lại cả danh sách
// trước khi chữ kịp hiện, trung vị 72ms/ký tự — chữ hiện chậm hơn tay gõ. Tách ra thế này thì lần
// vẽ khẩn cấp chỉ còn đúng cái ô; phần lọc chạy ở mức ưu tiên thấp và bị bỏ dở nếu gõ tiếp.
function SearchInput({ value, onSearch, ...props }) {
  const [text, setText] = useState(value)
  // Màn cha đổi giá trị từ bên ngoài (nút "Xoá bộ lọc") → ô theo. Khi transition của chính ô này
  // xong, value === text nên không làm gì.
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    if (value !== text) setText(value)
  }
  return (
    <Input
      type="search"
      {...props}
      value={text}
      onChange={(e) => {
        const next = e.target.value
        setText(next)
        startTransition(() => onSearch(next))
      }}
    />
  )
}

export default function WordListPanel({ onEditWord, onSelectTab }) {
  const { t } = useTranslation()
  const { decks, chapters, words, deckName, deckColor, deleteWord, patchWordLocal, updateWord } = useData()
  const { roleByGroupId, isSystemAdmin } = useGroups()
  const confirmDialog = useConfirm()
  const deckById = useDeckById(decks)
  const [search, setSearch] = useState('')
  const [deckFilter, setDeckFilter] = useState('all')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [sort, setSortState] = useState(() => {
    const stored = readStored(SORT_KEY, DEFAULT_SORT)
    return SORTS.includes(stored) ? stored : DEFAULT_SORT
  })
  const [showFilters, setShowFiltersState] = useState(() => readStored(FILTERS_OPEN_KEY, '0') === '1')
  const [page, setPage] = useState(1)

  const allTags = useAllTags(words)
  const posOptions = useMemo(() => usedPos(words), [words])
  const activeFilterCount = Object.values(filters).filter((v) => v !== 'all').length

  const setFilter = (key, value) => setFilters((prev) => ({ ...prev, [key]: value }))
  function setSort(value) {
    setSortState(value)
    writeStored(SORT_KEY, value)
  }
  function setShowFilters(open) {
    setShowFiltersState(open)
    writeStored(FILTERS_OPEN_KEY, open ? '1' : '0')
  }
  function clearFilters() {
    setSearch('')
    setDeckFilter('all')
    setFilters(NO_FILTERS)
  }

  // Chuỗi tìm kiếm của từng từ (từ + nghĩa + nhãn, viết thường) — tính MỘT lần mỗi khi danh sách
  // từ đổi, thay vì gọi toLowerCase() 3 lần cho mỗi từ ở MỖI phím gõ. Ngăn cách bằng "\n": ô tìm
  // kiếm một dòng không gõ được ký tự này nên chuỗi tìm không thể khớp vắt qua hai trường.
  const searchIndex = useMemo(
    () => words.map((w) => [w.word, w.meaning, w.meaning_en || '', ...(w.tags || [])].join('\n').toLowerCase()),
    [words],
  )

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    const tag = filters.tag.toLowerCase()
    const deckIds = deckIdsForFilter(deckFilter, decks)
    const list = []
    for (let i = 0; i < words.length; i++) {
      const w = words[i]
      if (deckIds && !deckIds.has(w.deck_id)) continue
      if (filters.tag !== 'all' && !(w.tags || []).some((x) => x.toLowerCase() === tag)) continue
      if (!matchesStatus(w, filters.status)) continue
      if (!matchesPos(w, filters.pos)) continue
      if (!matchesAdded(w, filters.added)) continue
      if (!matchesMissing(w, filters.missing)) continue
      if (q && !searchIndex[i].includes(q)) continue
      list.push(w)
    }
    return sortWords(list, sort)
  }, [words, decks, searchIndex, deckFilter, filters, sort, search])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))

  // Quay về trang 1 mỗi khi đổi bộ lọc/tìm kiếm, để không bị "kẹt" ở trang trống.
  // Cập nhật ngay trong lúc render (theo khuyến nghị của React cho việc "adjust state khi
  // props/state khác đổi") thay vì dùng effect — tránh 1 khung hình hiện tạm trang cũ.
  const filterKey = [search, deckFilter, sort, ...Object.values(filters)].join('\u0000')
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey)
    setPage(1)
  }

  // Nếu trang đã lưu vượt quá số trang hiện có (VD sau khi xoá bớt từ), hiển thị tạm về
  // trang cuối hợp lệ — tính trực tiếp lúc render, không cần effect riêng để "sửa" lại state.
  // Nếu sau đó số từ tăng trở lại (VD hoàn tác xoá), trang sẽ tự khớp lại mà không cần thêm effect.
  const currentPage = Math.min(page, pageCount)

  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, currentPage])

  function handleTagClick(tag) {
    // Chuẩn hoá về đúng dạng viết đang hiển thị trong dropdown lọc (allTags), để tránh
    // trường hợp cùng 1 nhãn được gõ khác chữ hoa/thường ở các từ khác nhau làm dropdown
    // hiện "không khớp" dù việc lọc vẫn đúng (lọc luôn so sánh không phân biệt hoa/thường).
    const canonical = allTags.find((x) => x.toLowerCase() === tag.toLowerCase()) || tag
    setFilter('tag', canonical)
    setShowFilters(true)
  }

  async function handleDelete(w) {
    const ok = await confirmDialog(
      t('words:list.confirmDelete.title', { word: w.word }),
      t('words:list.confirmDelete.text'),
      { okLabel: t('common:actions.delete'), danger: true },
    )
    if (ok) deleteWord(w)
  }

  // Đánh dấu nhanh "khó nhớ" ngay từ danh sách, không cần mở form sửa — cùng nhãn với nút
  // đánh dấu ở màn hình Học, để 2 nơi luôn đồng bộ trạng thái.
  function handleToggleHard(w) {
    const nextTags = toggleTag(w.tags, HARD_TAG)
    patchWordLocal(w.id, { tags: nextTags })
    updateWord(w.id, { tags: nextTags })
  }

  return (
    <>
      <PageHeader title={t('words:list.title')} description={t('words:list.savedCount', { count: words.length })} />
      <div className="mb-4 flex flex-wrap gap-2.5">
        <SearchInput
          className="min-w-40 flex-1 basis-full sm:basis-0 @3xl/main:max-w-[380px] @3xl/main:flex-none @3xl/main:basis-[380px]"
          placeholder={t('words:list.searchPlaceholder')}
          aria-label={t('words:list.searchLabel')}
          value={search}
          onSearch={setSearch}
        />
        <NativeSelect
          wrapperClassName="w-auto min-w-[150px] flex-1 sm:flex-none"
          aria-label={t('words:list.filterByDeck')}
          value={deckFilter}
          onChange={(e) => setDeckFilter(e.target.value)}
        >
          <NativeSelectOption value="all">{t('words:list.allDecks')}</NativeSelectOption>
          <DeckFilterOptions decks={decks} chapters={chapters} />
        </NativeSelect>
        <Button
          variant={showFilters ? 'secondary' : 'outline'}
          className="h-10 shrink-0"
          aria-expanded={showFilters}
          aria-controls="word-filters"
          onClick={() => setShowFilters(!showFilters)}
        >
          <SlidersHorizontal aria-hidden="true" />
          {t('words:list.filters.toggle')}
          {activeFilterCount > 0 && (
            <Badge className="ml-0.5 h-5 min-w-5 rounded-full px-1.5 tabular-nums">
              <span className="sr-only">{t('words:list.filters.activeCount', { count: activeFilterCount })}</span>
              <span aria-hidden="true">{activeFilterCount}</span>
            </Badge>
          )}
        </Button>
      </div>

      {showFilters && (
        <div
          id="word-filters"
          className="mb-4 grid grid-cols-2 gap-x-2.5 gap-y-3 rounded-lg border bg-secondary/30 p-3 @3xl/main:grid-cols-3"
        >
          <FilterSelect
            id="word-filter-status"
            label={t('words:list.filters.status.label')}
            value={filters.status}
            onChange={(v) => setFilter('status', v)}
          >
            <NativeSelectOption value="all">{t('words:list.filters.status.all')}</NativeSelectOption>
            {STATUS_FILTERS.map((v) => (
              <NativeSelectOption key={v} value={v}>
                {t(`words:list.filters.status.${v}`, { min: LEARNED_STUDY_COUNT, max: LEARNED_STUDY_COUNT - 1 })}
              </NativeSelectOption>
            ))}
          </FilterSelect>
          <FilterSelect
            id="word-filter-pos"
            label={t('words:list.filters.pos.label')}
            value={filters.pos}
            onChange={(v) => setFilter('pos', v)}
          >
            <NativeSelectOption value="all">{t('words:list.filters.pos.all')}</NativeSelectOption>
            {posOptions.map((p) => (
              <NativeSelectOption key={p} value={p}>
                {t(`words:pos.${p}`)}
              </NativeSelectOption>
            ))}
          </FilterSelect>
          <FilterSelect
            id="word-filter-added"
            label={t('words:list.filters.added.label')}
            value={filters.added}
            onChange={(v) => setFilter('added', v)}
          >
            <NativeSelectOption value="all">{t('words:list.filters.added.all')}</NativeSelectOption>
            {ADDED_FILTERS.map((v) => (
              <NativeSelectOption key={v} value={v}>
                {t(`words:list.filters.added.${v}`)}
              </NativeSelectOption>
            ))}
          </FilterSelect>
          <FilterSelect
            id="word-filter-missing"
            label={t('words:list.filters.missing.label')}
            value={filters.missing}
            onChange={(v) => setFilter('missing', v)}
          >
            <NativeSelectOption value="all">{t('words:list.filters.missing.all')}</NativeSelectOption>
            {MISSING_FILTERS.map((v) => (
              <NativeSelectOption key={v} value={v}>
                {t(`words:list.filters.missing.${v}`)}
              </NativeSelectOption>
            ))}
          </FilterSelect>
          {allTags.length > 0 && (
            <FilterSelect
              id="word-filter-tag"
              label={t('words:list.filterByTag')}
              value={filters.tag}
              onChange={(v) => setFilter('tag', v)}
            >
              <NativeSelectOption value="all">{t('words:list.allTags')}</NativeSelectOption>
              {allTags.map((tag) => (
                <NativeSelectOption key={tag} value={tag}>
                  {tag}
                </NativeSelectOption>
              ))}
            </FilterSelect>
          )}
          <FilterSelect id="word-sort" label={t('words:list.filters.sort.label')} value={sort} onChange={setSort}>
            {SORTS.map((v) => (
              <NativeSelectOption key={v} value={v}>
                {t(`words:list.filters.sort.${v}`)}
              </NativeSelectOption>
            ))}
          </FilterSelect>
          {activeFilterCount > 0 && (
            <div className="flex items-end justify-end">
              <Button variant="ghost" size="sm" onClick={() => setFilters(NO_FILTERS)}>
                {t('words:list.filters.clear')}
              </Button>
            </div>
          )}
        </div>
      )}

      {words.length === 0 ? (
        <EmptyState
          icon="📖"
          title={t('words:list.empty.title')}
          sub={t('words:list.empty.sub')}
          actionLabel={t('words:list.empty.action')}
          onAction={() => onSelectTab?.('add')}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="🔍"
          title={t('words:list.noMatch.title')}
          sub={t('words:list.noMatch.sub')}
          actionLabel={t('words:list.noMatch.action')}
          onAction={clearFilters}
        />
      ) : (
        <>
          <ul className={cn('grid gap-2 @5xl/main:grid-cols-2', MOTION.stagger)}>
            {pageItems.map((w) => {
              const isHard = hasTag(w.tags, HARD_TAG)
              return (
                // Màn hẹp: nội dung từ chiếm trọn 1 dòng, nhãn chủ đề + nút hành động xuống dòng dưới —
                // 3 nút 44px xếp cùng hàng với chữ sẽ bóp nghĩa của từ còn vài ký tự ở 360px.
                <li
                  key={w.id}
                  className={cn(
                    'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-secondary/50 p-3',
                    HOVER_ROW,
                  )}
                >
                  <div className="min-w-0 flex-1 basis-full sm:basis-0">
                    <span className="font-serif text-base font-semibold break-words">{w.word}</span>
                    {w.ipa && <span className="ml-2 font-mono text-xs text-muted-foreground">{w.ipa}</span>}
                    {w.pos?.length > 0 && (
                      <span className="ml-2 text-xs text-muted-foreground italic">{formatPos(w.pos)}</span>
                    )}
                    <div className="mt-0.5 text-sm break-words text-muted-foreground">{w.meaning}</div>
                    {w.meaning_en && (
                      <div lang="en" className="mt-0.5 text-sm break-words text-muted-foreground italic">
                        {w.meaning_en}
                      </div>
                    )}
                    {w.tags && w.tags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {w.tags.map((tag) => (
                          <Badge
                            key={tag}
                            asChild
                            variant="secondary"
                            className="border-border text-gold-text hover:bg-accent pointer-coarse:min-h-8 pointer-coarse:px-3"
                          >
                            <button type="button" onClick={() => handleTagClick(tag)}>
                              #{tag}
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  {/* Màu chủ đề do người dùng chọn chỉ nằm ở chấm tròn; chữ dùng token để luôn đủ tương phản ở cả 2 giao diện. */}
                  <Badge
                    variant="outline"
                    className="max-w-[45%] shrink justify-start gap-1.5 font-medium text-muted-foreground"
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ background: deckColor(w.deck_id) }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{deckName(w.deck_id)}</span>
                  </Badge>
                  <div className="ml-auto flex shrink-0 items-center gap-1">
                    {canManageWord(w, deckById, { roleByGroupId, isSystemAdmin }) ? (
                      <>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className={cn(isHard && 'text-gold-text hover:text-gold-text [&_svg]:fill-current')}
                          title={isHard ? t('words:list.unmarkHard') : t('words:list.markHard')}
                          aria-pressed={isHard}
                          aria-label={
                            isHard
                              ? t('words:list.unmarkHardLabel', { word: w.word })
                              : t('words:list.markHardLabel', { word: w.word })
                          }
                          onClick={() => handleToggleHard(w)}
                        >
                          <Flag aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          title={t('common:actions.edit')}
                          aria-label={t('words:list.editLabel', { word: w.word })}
                          onClick={() => onEditWord(w)}
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost-destructive"
                          title={t('common:actions.delete')}
                          aria-label={t('words:list.deleteLabel', { word: w.word })}
                          onClick={() => handleDelete(w)}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </>
                    ) : (
                      // Từ dùng chung của nhóm, không phải trưởng nhóm — chỉ xem/học, không sửa/xoá được.
                      <span
                        className="inline-flex size-8 items-center justify-center text-muted-foreground"
                        role="img"
                        title={t('words:list.sharedLocked')}
                        aria-label={t('words:list.sharedLocked')}
                      >
                        <Lock className="size-4" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          {pageCount > 1 && (
            // Điện thoại hẹp: nút Trước/Sau chỉ còn mũi tên (tên đầy đủ vẫn ở aria-label) để 5 phần
            // tử nằm gọn một hàng, không rớt nút "trang cuối" xuống dòng riêng.
            <div className="mt-4 flex items-center justify-center gap-1.5 sm:gap-2">
              <Button
                variant="outline"
                size="icon-sm"
                disabled={currentPage === 1}
                onClick={() => setPage(1)}
                aria-label={t('words:pagination.first')}
              >
                <ChevronsLeft aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
                aria-label={t('words:pagination.previous')}
              >
                <ChevronLeft aria-hidden="true" />
                <span className="hidden sm:inline">{t('words:pagination.previousShort')}</span>
              </Button>
              <span className="px-1.5 text-[13px] whitespace-nowrap text-muted-foreground">
                {t('words:list.pageInfo', { page: currentPage, pages: pageCount, count: filtered.length })}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === pageCount}
                onClick={() => setPage(currentPage + 1)}
                aria-label={t('words:pagination.next')}
              >
                <span className="hidden sm:inline">{t('words:pagination.nextShort')}</span>
                <ChevronRight aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={currentPage === pageCount}
                onClick={() => setPage(pageCount)}
                aria-label={t('words:pagination.last')}
              >
                <ChevronsRight aria-hidden="true" />
              </Button>
            </div>
          )}
        </>
      )}
    </>
  )
}

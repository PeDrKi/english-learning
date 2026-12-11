import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Globe,
  GraduationCap,
  Lightbulb,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import * as readingsApi from '../api/readingsApi'
import * as readingCollectionsApi from '../api/readingCollectionsApi'
import * as readingCommunityApi from '../api/readingCommunityApi'
import { useConfirm } from '../contexts/useConfirm'
import { useData } from '../contexts/useData'
import { usePhrases } from '../contexts/usePhrases'
import { useToast } from '../contexts/useToast'
import { DESKTOP_QUERY, useMediaQuery } from '../hooks/useMediaQuery'
import { apiErrorMessage } from '../lib/apiErrors'
import { extractCandidates } from '../lib/extractWords'
import { goToTab } from '../lib/navigate'
import { requestStudyDeck } from '../lib/studyIntent'
import {
  MAX_NOTE_TEXT,
  NOTE_TYPES,
  cleanSelection,
  highlightSegments,
  markUnknownWords,
  readingLabel,
  sentenceAround,
  splitParagraphs,
} from '../lib/readingNotes'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import ReadingCollectionDialog from './ReadingCollectionDialog'
import ShareReadingDialog from './ShareReadingDialog'

const MAX_NOTES = 300 // khớp giới hạn của BE (readings.schemas.js)
const MAX_CONTENT = { short: 1000, long: 50_000 }
const MAX_TRANSLATIONS = 500
const MAX_PHRASE = 500 // câu giao tiếp tối đa 500 ký tự (phrases.schemas.js)
const SAVE_DELAY_MS = 800
const SPLIT_KEY = 'tuvung-reading-split'
const KIND_KEY = 'tuvung-reading-kind'
const FILTER_KEY = 'tuvung-reading-collection'
const SPLIT_MIN = 25
const SPLIT_MAX = 75
const KINDS = ['short', 'long']
const emptyDraft = (kind, collectionId = null) => ({
  kind,
  title: '',
  content: '',
  notes: [],
  translations: [],
  collection_id: collectionId,
})
const kindOf = (r) => r.kind ?? 'long'

// Bộ lọc theo bộ bài đọc (migration 031): 'all' | 'notes' (bài lẻ, không thuộc bộ nào) | id của một bộ.
const FILTER_ALL = 'all'
const FILTER_NOTES = 'notes'
const isCollectionFilter = (f) => f !== FILTER_ALL && f !== FILTER_NOTES
const matchesFilter = (r, f) =>
  f === FILTER_ALL ? true : f === FILTER_NOTES ? !r.collection_id : r.collection_id === f

// Bài đúng loại (tab) và đúng bộ. Đang xem một bộ → theo thứ tự trang; còn lại → sửa gần nhất trước.
function visibleReadings(all, kind, filter) {
  const list = (all || []).filter((r) => kindOf(r) === kind && matchesFilter(r, filter))
  if (!isCollectionFilter(filter)) return list
  return list.toSorted(
    (a, b) => (a.position ?? 0) - (b.position ?? 0) || String(a.created_at).localeCompare(String(b.created_at)),
  )
}

function readFilter() {
  try {
    return localStorage.getItem(FILTER_KEY) || FILTER_ALL
  } catch {
    return FILTER_ALL
  }
}

// Màu theo loại ghi chú — dùng chung cho chỗ tô trong văn bản, viền thẻ ghi chú và nút chọn loại.
const TYPE_STYLE = {
  word: {
    mark: 'bg-sky-200/80 dark:bg-sky-400/30',
    border: 'border-l-sky-500',
    dot: 'bg-sky-500',
  },
  grammar: {
    mark: 'bg-violet-200/80 dark:bg-violet-400/30',
    border: 'border-l-violet-500',
    dot: 'bg-violet-500',
  },
  phrase: {
    mark: 'bg-emerald-200/80 dark:bg-emerald-400/30',
    border: 'border-l-emerald-500',
    dot: 'bg-emerald-500',
  },
}

function readSplit() {
  try {
    const v = Number(localStorage.getItem(SPLIT_KEY))
    return v >= SPLIT_MIN && v <= SPLIT_MAX ? v : 55
  } catch {
    return 55
  }
}

const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

function readKind() {
  try {
    const v = localStorage.getItem(KIND_KEY)
    return KINDS.includes(v) ? v : 'long'
  } catch {
    return 'long'
  }
}

const toDraft = (r) => ({
  kind: kindOf(r),
  title: r.title || '',
  content: r.content || '',
  notes: Array.isArray(r.notes) ? r.notes : [],
  translations: Array.isArray(r.translations) ? r.translations : [],
  collection_id: r.collection_id ?? null,
})

/**
 * Trang "Đọc & ghi chú", chia 2 phần:
 *  - Câu / đoạn ngắn (1 hoặc vài câu): một ô bản dịch tự viết, kèm danh sách các câu đã lưu.
 *  - Bài đọc dài (nhiều câu, nhiều đoạn): mỗi đoạn văn một ô bản dịch tự viết đặt song song.
 * Không có dịch máy — người học tự dịch và ghi chú từ mới. Bên phải là sổ ghi chú những gì trích
 * ra (từ mới, mẫu ngữ pháp, câu thông dụng). Hai cột kéo giãn được trên máy tính; trên điện thoại
 * chuyển qua lại bằng 2 thẻ.
 *
 * Mọi thay đổi tự lưu lên server (bảng readings) sau ~1 giây ngừng gõ. Ghi chú từ vựng / câu
 * thông dụng có thể đẩy tiếp vào Sổ từ / Câu giao tiếp để ôn bằng SRS như thường.
 */
export default function ReadingPanel() {
  const { t } = useTranslation()
  const toast = useToast()
  const confirmDialog = useConfirm()
  const { words, addWord, decks = [], updateWord, upsertDeckLocal } = useData()
  const { phrases = [], createPhrase, editPhrase } = usePhrases()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)

  const [readings, setReadings] = useState(null) // null = đang tải
  const [kind, setKind] = useState(readKind)
  const [collections, setCollections] = useState([])
  const [filter, setFilterState] = useState(readFilter)
  const [collectionDialog, setCollectionDialog] = useState(null) // null | { collection: null (tạo mới) | collection }
  const [shareDialog, setShareDialog] = useState(null) // null | { type: 'collection' | 'reading', target }
  // Số đề xuất sửa đang chờ mình duyệt ở từng bài (migration 034): { [reading_id]: count }.
  const [pendingCounts, setPendingCounts] = useState({})
  useEffect(() => {
    let alive = true
    readingCommunityApi.pendingSuggestionCounts().then(({ data, error }) => {
      if (alive && !error) setPendingCounts(Object.fromEntries(data.map((x) => [x.reading_id, x.count])))
    })
    return () => {
      alive = false
    }
  }, [])
  const [currentId, setCurrentId] = useState(null) // null = bài mới, chưa lưu lần nào
  const [draft, setDraft] = useState(() => emptyDraft(kind))
  const [editing, setEditing] = useState(true)
  const [status, setStatus] = useState('saved')
  const [mobilePane, setMobilePane] = useState('text')
  const [focusNoteId, setFocusNoteId] = useState(null)

  // Lưu tự động: ref giữ bản mới nhất để lệnh lưu đang xếp hàng luôn gửi đúng nội dung hiện tại.
  const draftRef = useRef(draft)
  const idRef = useRef(null)
  const timerRef = useRef(null)
  const chainRef = useRef(Promise.resolve())
  const pendingRef = useRef(false)

  const flush = useCallback(() => {
    clearTimeout(timerRef.current)
    if (!pendingRef.current) return chainRef.current
    pendingRef.current = false
    chainRef.current = chainRef.current.then(async () => {
      const snapshot = draftRef.current
      const isBlank =
        !snapshot.content.trim() &&
        !snapshot.title.trim() &&
        snapshot.notes.length === 0 &&
        !snapshot.translations.some((x) => x.trim())
      if (!idRef.current && isBlank) {
        setStatus('saved')
        return
      }
      setStatus('saving')
      // Ghi chú đang bị xoá trắng (người dùng gõ lại) chưa gửi — BE không nhận ghi chú rỗng.
      const notes = snapshot.notes.filter((n) => n.text.trim())
      const payload = {
        title: snapshot.title,
        content: snapshot.content,
        notes,
        translations: snapshot.translations.slice(0, MAX_TRANSLATIONS),
      }
      const { data, error } = idRef.current
        ? await readingsApi.updateReading(idRef.current, payload)
        : await readingsApi.insertReading({
            ...payload,
            kind: snapshot.kind,
            collection_id: snapshot.collection_id ?? null,
          })
      if (error) {
        pendingRef.current = true // lần sửa sau sẽ thử gửi lại
        setStatus('error')
        toast(t('reading:saveFailed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      if (!idRef.current) {
        idRef.current = data.id
        setCurrentId(data.id)
      }
      setReadings((prev) => [data, ...(prev || []).filter((r) => r.id !== data.id)])
      setStatus(pendingRef.current ? 'unsaved' : 'saved')
    })
    return chainRef.current
  }, [t, toast])

  const updateDraft = useCallback(
    (patch) => {
      const next = { ...draftRef.current, ...(typeof patch === 'function' ? patch(draftRef.current) : patch) }
      draftRef.current = next
      setDraft(next)
      pendingRef.current = true
      setStatus('unsaved')
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(flush, SAVE_DELAY_MS)
    },
    [flush],
  )

  // Rời trang khi còn thay đổi chưa gửi → gửi ngay.
  useEffect(() => () => void flush(), [flush])

  const openReading = useCallback((reading, forKind, forCollection = null) => {
    const d = reading ? toDraft(reading) : emptyDraft(forKind, forCollection)
    idRef.current = reading?.id ?? null
    draftRef.current = d
    setCurrentId(reading?.id ?? null)
    setDraft(d)
    setEditing(!d.content.trim())
    setStatus('saved')
    setFocusNoteId(null)
    setMobilePane('text')
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([readingsApi.listReadings(), readingCollectionsApi.listCollections()]).then(([res, colRes]) => {
      if (cancelled) return
      const cols = colRes.error ? [] : colRes.data || []
      if (colRes.error) toast(t('reading:collections.loadFailed', { message: apiErrorMessage(colRes.error) }), 'error')
      setCollections(cols)
      // Bộ đã nhớ lần trước không còn (bị xoá ở máy khác) → về "Tất cả".
      let f = readFilter() // bộ đang xem lần trước (state lúc mở trang cũng lấy từ đây)
      if (isCollectionFilter(f) && !cols.some((c) => c.id === f)) {
        f = FILTER_ALL
        setFilterState(f)
      }
      if (res.error) {
        toast(t('reading:loadFailed', { message: apiErrorMessage(res.error) }), 'error')
        setReadings([])
        return
      }
      setReadings(res.data)
      const first = visibleReadings(res.data, draftRef.current.kind, f)[0]
      if (first) openReading(first)
      else if (isCollectionFilter(f)) openReading(null, draftRef.current.kind, f)
    })
    return () => {
      cancelled = true
    }
  }, [openReading, t, toast])

  const list = useMemo(() => visibleReadings(readings, kind, filter), [readings, kind, filter])
  const filterCollection = isCollectionFilter(filter) ? (collections.find((c) => c.id === filter) ?? null) : null
  const currentCollection = collections.find((c) => c.id === draft.collection_id) ?? null
  const newIn = (f) => (isCollectionFilter(f) ? f : null) // bài mới tạo khi đang xem một bộ thì vào bộ đó

  async function switchTo(id) {
    await flush()
    openReading(id ? readings.find((r) => r.id === id) : null, kind, newIn(filter))
  }

  function persistFilter(next) {
    setFilterState(next)
    try {
      localStorage.setItem(FILTER_KEY, next)
    } catch {
      // không nhớ được thì lần sau về "Tất cả"
    }
  }

  async function selectFilter(next) {
    if (next === filter) return
    await flush()
    persistFilter(next)
    openReading(visibleReadings(readings, kind, next)[0] ?? null, kind, newIn(next))
  }

  async function switchKind(next) {
    if (next === kind) return
    await flush()
    setKind(next)
    try {
      localStorage.setItem(KIND_KEY, next)
    } catch {
      // không nhớ được thì lần sau về mặc định
    }
    openReading(visibleReadings(readings, next, filter)[0] ?? null, next, newIn(filter))
  }

  async function handleDelete() {
    const ok = await confirmDialog(
      t('reading:deleteConfirm.title'),
      t('reading:deleteConfirm.text', { count: draft.notes.length }),
      { okLabel: t('reading:deleteConfirm.confirm'), danger: true },
    )
    if (!ok) return
    clearTimeout(timerRef.current)
    pendingRef.current = false
    await chainRef.current
    const id = idRef.current
    if (id) {
      const { error } = await readingsApi.deleteReading(id)
      if (error) {
        toast(t('reading:deleteFailed', { message: apiErrorMessage(error) }), 'error')
        return
      }
    }
    const rest = (readings || []).filter((r) => r.id !== id)
    setReadings(rest)
    if (draft.collection_id) bumpCount(draft.collection_id, -1)
    openReading(visibleReadings(rest, kind, filter)[0] ?? null, kind, newIn(filter))
  }

  // ---- Bộ bài đọc ----
  const bumpCount = (collectionId, delta) =>
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId ? { ...c, reading_count: Math.max(0, (c.reading_count || 0) + delta) } : c,
      ),
    )
  // Chủ đề gắn được với bộ: chủ đề mình thêm từ được (không phải chủ đề cộng đồng chỉ lưu vào thư viện).
  const linkableDecks = useMemo(() => decks.filter((d) => !d.followed), [decks])
  const deckWordCount = (deckId) => (deckId ? words.filter((w) => w.deck_id === deckId).length : 0)

  const wordById = useMemo(() => new Map(words.map((w) => [w.id, w])), [words])
  const phraseById = useMemo(() => new Map(phrases.map((x) => [x.id, x])), [phrases])

  // Chuyển bài sang bộ khác / về "Ghi chú". Bộ mới có chủ đề → hỏi có chuyển luôn các từ / câu đã lưu
  // từ bài này sang chủ đề đó không (mặc định: có).
  async function moveReading(value) {
    const collectionId = value || null
    const from = draftRef.current.collection_id ?? null
    if (collectionId === from) return
    const target = collections.find((c) => c.id === collectionId) ?? null
    if (!idRef.current) {
      // Bài mới chưa lưu: chỉ đổi trong bản nháp — lần lưu đầu sẽ gửi kèm.
      draftRef.current = { ...draftRef.current, collection_id: collectionId }
      setDraft(draftRef.current)
      return
    }
    await flush()
    const { data, error } = await readingsApi.updateReading(idRef.current, { collection_id: collectionId })
    if (error) {
      toast(t('reading:collections.moveFailed', { message: apiErrorMessage(error) }), 'error')
      return
    }
    setReadings((prev) => (prev || []).map((r) => (r.id === data.id ? data : r)))
    draftRef.current = { ...draftRef.current, collection_id: data.collection_id ?? null }
    setDraft(draftRef.current)
    if (from) bumpCount(from, -1)
    if (collectionId) bumpCount(collectionId, 1)
    // Vẫn thấy bài vừa chuyển: chuyển bộ lọc theo bài.
    persistFilter(collectionId || FILTER_NOTES)
    toast(
      target ? t('reading:collections.moved', { name: target.name }) : t('reading:collections.movedToNotes'),
      'success',
    )
    if (target?.deck_id) await offerMoveSaved(target)
  }

  async function offerMoveSaved(target) {
    const deckId = target.deck_id
    const items = draftRef.current.notes
      .map((n) => n.saved_to)
      .filter(Boolean)
      .filter((s) => {
        const item = s.kind === 'word' ? wordById.get(s.id) : phraseById.get(s.id)
        return item && item.deck_id !== deckId
      })
    if (items.length === 0) return
    const deck = target.deck_name || target.name
    const ok = await confirmDialog(
      t('reading:collections.moveSaved.title'),
      t('reading:collections.moveSaved.text', { count: items.length, deck }),
      { okLabel: t('reading:collections.moveSaved.ok') },
    )
    if (!ok) return
    for (const s of items) {
      if (s.kind === 'word') await updateWord(s.id, { deck_id: deckId })
      else await editPhrase(s.id, { deck_id: deckId })
    }
    toast(t('reading:collections.movedSaved', { count: items.length, deck }), 'success')
  }

  // Đổi thứ tự trang trong bộ đang xem: đổi chỗ với trang kề bên rồi đánh số lại 0, 1, 2…
  async function movePage(step) {
    const ordered = visibleReadings(readings, kind, filter)
    const index = ordered.findIndex((r) => r.id === currentId)
    const other = index + step
    if (index < 0 || other < 0 || other >= ordered.length) return
    await flush()
    const next = [...ordered]
    ;[next[index], next[other]] = [next[other], next[index]]
    const changed = next.map((r, i) => ({ r, i })).filter(({ r, i }) => (r.position ?? 0) !== i)
    const results = await Promise.all(changed.map(({ r, i }) => readingsApi.updateReading(r.id, { position: i })))
    const failed = results.find((x) => x.error)
    if (failed) toast(t('reading:collections.moveFailed', { message: apiErrorMessage(failed.error) }), 'error')
    const updated = new Map(results.filter((x) => x.data).map((x) => [x.data.id, x.data]))
    setReadings((prev) => (prev || []).map((r) => updated.get(r.id) ?? r))
  }

  // ---- Chia sẻ ra cộng đồng (migration 033) ----
  const currentReading = currentId ? (readings || []).find((r) => r.id === currentId) : null
  const pendingForCurrent = currentId ? (pendingCounts[currentId] ?? 0) : 0
  function applyShare(type, id, patch) {
    if (type === 'collection') setCollections((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
    else setReadings((prev) => (prev || []).map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }
  // Mở trang công khai ở Khám phá (đổi URL rồi phát popstate — cách useTabRoute nghe).
  function viewPublic(type, id) {
    const param = type === 'collection' ? 'rcollection' : 'reading'
    window.history.pushState({ tab: 'explore' }, '', `/explore?${param}=${id}`)
    window.dispatchEvent(new PopStateEvent('popstate', { state: { tab: 'explore' } }))
  }

  function studyDeck(deckId) {
    requestStudyDeck(deckId)
    goToTab('study')
  }

  async function submitCollection(payload) {
    const editing = collectionDialog?.collection
    const { data, error } = editing
      ? await readingCollectionsApi.updateCollection(editing.id, payload)
      : await readingCollectionsApi.createCollection(payload)
    if (error) {
      toast(t('reading:collections.saveFailed', { message: apiErrorMessage(error) }), 'error')
      return false
    }
    const { deck, ...collection } = data
    if (deck) upsertDeckLocal?.(deck)
    else if (collection.deck_id && collection.deck_name && decks.some((d) => d.id === collection.deck_id)) {
      upsertDeckLocal?.({ id: collection.deck_id, name: collection.deck_name })
    }
    if (editing) {
      setCollections((prev) => prev.map((c) => (c.id === collection.id ? collection : c)))
      toast(t('reading:collections.saved'), 'success')
    } else {
      setCollections((prev) => [...prev, collection])
      toast(t('reading:collections.created', { name: collection.name }), 'success')
      await flush()
      persistFilter(collection.id)
      openReading(null, kind, collection.id)
    }
    return true
  }

  async function deleteCollection({ deleteReadings }) {
    const c = collectionDialog?.collection
    if (!c) return false
    const ok = await confirmDialog(
      t('reading:collections.dialog.deleteTitle', { name: c.name }),
      t(deleteReadings ? 'reading:collections.dialog.deleteAlso' : 'reading:collections.dialog.deleteKeep'),
      { okLabel: t('reading:collections.dialog.delete'), danger: true },
    )
    if (!ok) return false
    await flush()
    const { error } = await readingCollectionsApi.deleteCollection(c.id, { deleteReadings })
    if (error) {
      toast(t('reading:collections.saveFailed', { message: apiErrorMessage(error) }), 'error')
      return false
    }
    const rest = deleteReadings
      ? (readings || []).filter((r) => r.collection_id !== c.id)
      : (readings || []).map((r) => (r.collection_id === c.id ? { ...r, collection_id: null, position: 0 } : r))
    setReadings(rest)
    setCollections((prev) => prev.filter((x) => x.id !== c.id))
    persistFilter(FILTER_ALL)
    openReading(visibleReadings(rest, kind, FILTER_ALL)[0] ?? null, kind)
    toast(t('reading:collections.deleted'), 'success')
    return true
  }

  // Bản dịch tự viết: mỗi đoạn một ô (bài ngắn chỉ dùng ô 0).
  const updateTranslation = useCallback(
    (index, value) =>
      updateDraft((d) => {
        const translations = [...d.translations]
        while (translations.length < index) translations.push('')
        translations[index] = value
        return { translations }
      }),
    [updateDraft],
  )

  // ---- Ghi chú ----
  const wordByText = useMemo(() => new Map(words.map((w) => [w.word.trim().toLowerCase(), w])), [words])
  const phraseByText = useMemo(
    () => new Map(phrases.filter((x) => x.phrase).map((x) => [x.phrase.trim().toLowerCase(), x])),
    [phrases],
  )
  const library = useMemo(() => new Set(wordByText.keys()), [wordByText])
  const phraseLibrary = useMemo(() => new Set(phraseByText.keys()), [phraseByText])

  function addNote(type, rawText, { start, end, example } = {}) {
    const text = cleanSelection(rawText)
    if (!text) return false
    if (text.length > MAX_NOTE_TEXT) {
      toast(t('reading:selection.tooLong', { max: MAX_NOTE_TEXT }), 'error')
      return false
    }
    const notes = draftRef.current.notes
    const dup = notes.find((n) => n.type === type && n.text.toLowerCase() === text.toLowerCase())
    if (dup) {
      toast(t('reading:selection.duplicate', { text }), 'info')
      setFocusNoteId(dup.id)
      return false
    }
    if (notes.length >= MAX_NOTES) {
      toast(t('reading:limitReached', { max: MAX_NOTES }), 'error')
      return false
    }
    const content = draftRef.current.content
    const sentence = example ?? (start != null ? sentenceAround(content, start, end) : '')
    const note = {
      id: newId(),
      type,
      text,
      meaning: '',
      explanation: '',
      example: sentence.slice(0, 2000),
      saved_to: null,
    }
    updateDraft((d) => ({ notes: [...d.notes, note] }))
    setFocusNoteId(note.id)
    toast(t('reading:selection.added', { text: text.length > 40 ? `${text.slice(0, 40)}…` : text }), 'success')
    return true
  }

  const updateNote = useCallback(
    (id, patch) => updateDraft((d) => ({ notes: d.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) })),
    [updateDraft],
  )
  const removeNote = useCallback(
    (id) => updateDraft((d) => ({ notes: d.notes.filter((n) => n.id !== id) })),
    [updateDraft],
  )

  // Mỗi ghi chú (từ vựng / ngữ pháp / câu thông dụng) do NGƯỜI HỌC chọn: thêm vào Sổ từ, thêm vào Câu
  // giao tiếp, hoặc để nguyên trong ghi chú (mặc định — không tự thêm gì). Đã có sẵn (cùng chữ) thì chỉ
  // liên kết, không tạo bản trùng. Bài thuộc một bộ có chủ đề → mục mới vào chủ đề đó.
  async function saveToLibrary(note, target) {
    const text = note.text.trim()
    const key = text.toLowerCase()
    const deck_id = currentCollection?.deck_id ?? null
    const meaning = note.meaning.trim()
    if (target === 'word') {
      const existing = wordByText.get(key)
      if (existing) {
        updateNote(note.id, { saved_to: { kind: 'word', id: existing.id } })
        toast(t('reading:note.linkedWord', { text }), 'info')
        return
      }
      if (!meaning) return
      const saved = await addWord({ word: text, meaning, example: note.example, deck_id })
      if (saved) updateNote(note.id, { saved_to: { kind: 'word', id: saved.id } })
      return
    }
    const existing = phraseByText.get(key)
    if (existing) {
      updateNote(note.id, { saved_to: { kind: 'phrase', id: existing.id } })
      toast(t('reading:note.linkedPhrase', { text }), 'info')
      return
    }
    if (!meaning) return
    const saved = await createPhrase({
      phrase: text,
      meaning,
      example: note.example,
      usage_context: note.explanation,
      deck_id,
    })
    if (saved) updateNote(note.id, { saved_to: { kind: 'phrase', id: saved.id } })
  }

  // Câu ngắn: lưu CẢ CÂU vào Câu giao tiếp, nghĩa = bản dịch tự viết. Ghi lại thành một ghi chú
  // "câu thông dụng" đã lưu, để lần sau mở ra vẫn thấy "Đã lưu" và không lưu trùng.
  const sentenceText = cleanSelection(draft.content)
  const sentenceNote = draft.notes.find(
    (n) => n.type === 'phrase' && n.text.toLowerCase() === sentenceText.toLowerCase(),
  )
  async function saveSentence() {
    const meaning = (draftRef.current.translations[0] || '').trim()
    if (!sentenceText || !meaning || sentenceText.length > MAX_PHRASE || sentenceNote?.saved_to) return
    const saved = await createPhrase({
      phrase: sentenceText,
      meaning,
      example: '',
      usage_context: '',
      deck_id: currentCollection?.deck_id ?? null,
    })
    if (!saved) return
    const saved_to = { kind: 'phrase', id: saved.id }
    if (sentenceNote) updateNote(sentenceNote.id, { meaning, saved_to })
    else {
      const note = { id: newId(), type: 'phrase', text: sentenceText, meaning, explanation: '', example: '', saved_to }
      updateDraft((d) => ({ notes: [...d.notes, note] }))
    }
  }

  function showNote(id) {
    setFocusNoteId(id)
    if (!isDesktop) setMobilePane('notes')
  }

  // ---- Chia cột ----
  const [split, setSplit] = useState(readSplit)
  const splitRef = useRef(null)
  const setSplitClamped = useCallback((value) => {
    const v = Math.round(Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, value)))
    setSplit(v)
    try {
      localStorage.setItem(SPLIT_KEY, String(v))
    } catch {
      // không lưu được thì thôi — lần sau về độ rộng mặc định
    }
  }, [])

  function startDrag(e) {
    const box = splitRef.current?.getBoundingClientRect()
    if (!box) return
    e.preventDefault()
    const handle = e.currentTarget
    handle.setPointerCapture?.(e.pointerId)
    const move = (ev) => setSplitClamped(((ev.clientX - box.left) / box.width) * 100)
    const up = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', up)
      handle.removeEventListener('pointercancel', up)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', up)
    handle.addEventListener('pointercancel', up)
  }

  function onSplitKey(e) {
    const step = e.shiftKey ? 10 : 5
    if (e.key === 'ArrowLeft') setSplitClamped(split - step)
    else if (e.key === 'ArrowRight') setSplitClamped(split + step)
    else if (e.key === 'Home') setSplitClamped(SPLIT_MIN)
    else if (e.key === 'End') setSplitClamped(SPLIT_MAX)
    else return
    e.preventDefault()
  }

  if (readings === null) {
    return (
      <div>
        <PageHeader title={t('reading:title')} description={t('reading:description')} />
        <p className="text-sm text-muted-foreground">…</p>
      </div>
    )
  }

  const textPane = (
    <TextPane
      draft={draft}
      editing={editing}
      onEdit={() => setEditing(true)}
      onDone={() => setEditing(false)}
      onChangeContent={(content) => updateDraft({ content })}
      onChangeTranslation={updateTranslation}
      onAddNote={addNote}
      onShowNote={showNote}
      library={library}
      sentence={
        draft.kind === 'short'
          ? {
              tooLong: sentenceText.length > MAX_PHRASE,
              saved: Boolean(sentenceNote?.saved_to),
              onSave: saveSentence,
            }
          : null
      }
    />
  )
  const notesPane = (
    <NotesPane
      notes={draft.notes}
      library={library}
      phraseLibrary={phraseLibrary}
      focusNoteId={focusNoteId}
      onUpdate={updateNote}
      onRemove={removeNote}
      onSave={saveToLibrary}
    />
  )

  return (
    <div>
      <PageHeader title={t('reading:title')} description={t('reading:description')} />

      <Tabs value={kind} onValueChange={switchKind}>
        <TabsList className="mb-1 w-full max-w-[460px]">
          {KINDS.map((k) => (
            <TabsTrigger key={k} value={k}>
              {t(`reading:kinds.${k}`)}
              <span className="ml-1 tabular-nums opacity-75">({readings.filter((r) => kindOf(r) === k).length})</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <p className="mb-3 text-xs text-muted-foreground">{t(`reading:kindHints.${kind}`)}</p>

      {/* Bộ bài đọc: lọc theo bộ, tạo bộ mới, quản lý bộ đang xem, học chủ đề đi kèm. */}
      <div className="mb-2 flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-48">
          <Label htmlFor="reading-collection-filter" className="mb-1 text-xs text-muted-foreground">
            {t('reading:collections.label')}
          </Label>
          <NativeSelect
            id="reading-collection-filter"
            className="w-full"
            value={filter}
            onChange={(e) => selectFilter(e.target.value)}
          >
            <NativeSelectOption value={FILTER_ALL}>{t('reading:collections.all')}</NativeSelectOption>
            <NativeSelectOption value={FILTER_NOTES}>{t('reading:collections.notes')}</NativeSelectOption>
            {collections.map((c) => (
              <NativeSelectOption key={c.id} value={c.id}>
                {c.is_public ? '🌐 ' : ''}
                {c.name} ({c.reading_count ?? 0})
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Button variant="outline" onClick={() => setCollectionDialog({ collection: null })}>
          <Plus className="size-4" aria-hidden="true" />
          {t('reading:collections.new')}
        </Button>
        {filterCollection && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollectionDialog({ collection: filterCollection })}
            aria-label={t('reading:collections.manage')}
            title={t('reading:collections.manage')}
          >
            <Settings2 className="size-4" aria-hidden="true" />
          </Button>
        )}
        {filterCollection && (
          <Button
            variant={filterCollection.is_public ? 'secondary' : 'ghost'}
            size={filterCollection.is_public ? 'default' : 'icon'}
            onClick={() => setShareDialog({ type: 'collection', target: filterCollection })}
            aria-label={t('community:readingShare.button')}
            title={t('community:readingShare.button')}
          >
            <Globe className="size-4" aria-hidden="true" />
            {filterCollection.is_public && t('community:readingShare.publicBadge')}
          </Button>
        )}
        {filterCollection?.deck_id && deckWordCount(filterCollection.deck_id) > 0 && (
          <Button variant="secondary" onClick={() => studyDeck(filterCollection.deck_id)}>
            <GraduationCap className="size-4" aria-hidden="true" />
            {t('reading:collections.study', { count: deckWordCount(filterCollection.deck_id) })}
          </Button>
        )}
      </div>
      <p className="mb-3 text-xs text-muted-foreground">
        {filterCollection
          ? filterCollection.deck_id
            ? t('reading:collections.savesTo', { deck: filterCollection.deck_name || filterCollection.name })
            : t('reading:collections.noDeck')
          : filter === FILTER_NOTES
            ? t('reading:collections.notesHint')
            : null}
      </p>

      <div className="mb-4 flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Label htmlFor="reading-picker" className="sr-only">
            {t('reading:picker')}
          </Label>
          <NativeSelect
            id="reading-picker"
            className="w-full"
            value={currentId ?? ''}
            onChange={(e) => switchTo(e.target.value || null)}
          >
            {currentId === null && (
              <NativeSelectOption value="">{readingLabel(draft, t('reading:untitled'))}</NativeSelectOption>
            )}
            {list.map((r) => (
              <NativeSelectOption key={r.id} value={r.id}>
                {r.id === currentId
                  ? readingLabel(draft, t('reading:untitled'))
                  : readingLabel(r, t('reading:untitled'))}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        {filterCollection && currentId && list.length > 1 && (
          <>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => movePage(-1)}
              disabled={list[0]?.id === currentId}
              aria-label={t('reading:collections.moveUp')}
              title={t('reading:collections.moveUp')}
            >
              <ArrowUp className="size-4" aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => movePage(1)}
              disabled={list.at(-1)?.id === currentId}
              aria-label={t('reading:collections.moveDown')}
              title={t('reading:collections.moveDown')}
            >
              <ArrowDown className="size-4" aria-hidden="true" />
            </Button>
          </>
        )}
        <Button variant="outline" onClick={() => switchTo(null)} disabled={currentId === null && !draft.content.trim()}>
          <Plus className="size-4" aria-hidden="true" />
          {t(`reading:newReading.${kind}`)}
        </Button>
        {pendingForCurrent > 0 && (
          <Button variant="default" onClick={() => viewPublic('reading', currentId)}>
            {t('community:readingReview.pendingButton', { count: pendingForCurrent })}
          </Button>
        )}
        <Button
          variant={currentReading?.is_public ? 'secondary' : 'ghost'}
          size={currentReading?.is_public ? 'default' : 'icon'}
          onClick={() => setShareDialog({ type: 'reading', target: currentReading })}
          disabled={!currentReading}
          aria-label={t('community:readingShare.button')}
          title={t('community:readingShare.button')}
        >
          <Globe className="size-4" aria-hidden="true" />
          {currentReading?.is_public && t('community:readingShare.publicBadge')}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleDelete}
          disabled={currentId === null && !draft.content.trim()}
          aria-label={t('reading:deleteReading')}
          title={t('reading:deleteReading')}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="mb-3 flex items-center gap-3">
        <Label htmlFor="reading-title" className="sr-only">
          {t('reading:titleLabel')}
        </Label>
        <Input
          id="reading-title"
          value={draft.title}
          maxLength={200}
          placeholder={t('reading:titlePlaceholder')}
          onChange={(e) => updateDraft({ title: e.target.value })}
          className="font-serif text-base"
        />
        <Label htmlFor="reading-collection" className="sr-only">
          {t('reading:collections.readingIn')}
        </Label>
        <NativeSelect
          id="reading-collection"
          className="w-36 shrink-0 sm:w-44"
          value={draft.collection_id ?? ''}
          onChange={(e) => moveReading(e.target.value)}
          title={t('reading:collections.readingIn')}
        >
          <NativeSelectOption value="">{t('reading:collections.notes')}</NativeSelectOption>
          {collections.map((c) => (
            <NativeSelectOption key={c.id} value={c.id}>
              {c.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <span
          className={cn(
            'shrink-0 text-xs whitespace-nowrap',
            status === 'error' ? 'text-destructive' : 'text-muted-foreground',
          )}
          aria-live="polite"
        >
          {t(`reading:status.${status}`)}
        </span>
      </div>

      {isDesktop ? (
        <div
          ref={splitRef}
          className={cn(
            'flex min-h-[440px] overflow-hidden rounded-xl border bg-card',
            kind === 'long' ? 'h-[calc(100dvh-290px)]' : 'h-[460px]',
          )}
        >
          <section
            className="flex min-w-0 flex-col"
            style={{ width: `${split}%` }}
            aria-label={t('reading:panes.text')}
          >
            {textPane}
          </section>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t('reading:panes.resize')}
            aria-valuemin={SPLIT_MIN}
            aria-valuemax={SPLIT_MAX}
            aria-valuenow={split}
            tabIndex={0}
            onPointerDown={startDrag}
            onKeyDown={onSplitKey}
            onDoubleClick={() => setSplitClamped(55)}
            title={t('reading:panes.resize')}
            className="group relative w-2 shrink-0 cursor-col-resize touch-none border-x bg-muted/40 outline-none hover:bg-primary/20 focus-visible:bg-primary/30"
          >
            <span className="absolute top-1/2 left-1/2 h-10 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-border group-hover:bg-primary/60" />
          </div>
          <section
            className="flex min-w-0 flex-1 flex-col"
            aria-label={t('reading:panes.notes', { count: draft.notes.length })}
          >
            {notesPane}
          </section>
        </div>
      ) : (
        <div>
          <div role="tablist" className="mb-2 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            {['text', 'notes'].map((pane) => (
              <button
                key={pane}
                type="button"
                role="tab"
                aria-selected={mobilePane === pane}
                onClick={() => setMobilePane(pane)}
                className={cn(
                  'min-h-10 rounded-md text-sm font-medium transition-colors',
                  mobilePane === pane ? 'bg-background shadow-sm' : 'text-muted-foreground',
                )}
              >
                {pane === 'text' ? t('reading:panes.text') : t('reading:panes.notes', { count: draft.notes.length })}
              </button>
            ))}
          </div>
          {/* Điện thoại: không đặt chiều cao cố định — cả trang cuộn một lần, không lồng hai thanh cuộn. */}
          <div className="flex flex-col rounded-xl border bg-card">{mobilePane === 'text' ? textPane : notesPane}</div>
        </div>
      )}

      {shareDialog && (
        <ShareReadingDialog
          type={shareDialog.type}
          target={shareDialog.target}
          onClose={() => setShareDialog(null)}
          onChanged={(patch) => applyShare(shareDialog.type, shareDialog.target.id, patch)}
          onViewPublic={() => viewPublic(shareDialog.type, shareDialog.target.id)}
        />
      )}

      {collectionDialog && (
        <ReadingCollectionDialog
          collection={collectionDialog.collection}
          decks={linkableDecks}
          onSubmit={submitCollection}
          onDelete={deleteCollection}
          onClose={() => setCollectionDialog(null)}
        />
      )}

      {kind === 'short' && list.length > 0 && (
        <ShortList items={list} currentId={currentId} draft={draft} onOpen={(id) => id !== currentId && switchTo(id)} />
      )}
    </div>
  )
}

// ------------------------------------------------------------------
// Danh sách câu ngắn đã lưu: câu tiếng Anh + bản dịch tự viết, bấm để mở.
// ------------------------------------------------------------------
function ShortList({ items, currentId, draft, onOpen }) {
  const { t } = useTranslation()
  return (
    <section className="mt-6" aria-labelledby="short-list-title">
      <h2 id="short-list-title" className="mb-2 text-sm font-semibold">
        {t('reading:shortList.title', { count: items.length })}
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((r) => {
          const shown = r.id === currentId ? draft : r
          const translation = (shown.translations?.[0] || '').trim()
          return (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onOpen(r.id)}
                aria-current={r.id === currentId ? 'true' : undefined}
                className={cn(
                  'w-full rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary/60',
                  r.id === currentId && 'border-primary ring-2 ring-primary/20',
                )}
              >
                <span className="line-clamp-2 font-serif text-[15px]">
                  {shown.content.trim() || t('reading:untitled')}
                </span>
                <span
                  className={cn(
                    'mt-1 line-clamp-2 block text-sm',
                    translation ? 'text-muted-foreground' : 'italic text-muted-foreground/70',
                  )}
                >
                  {translation || t('reading:shortList.noTranslation')}
                </span>
                {shown.notes.length > 0 && (
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t('reading:shortList.notes', { count: shown.notes.length })}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// ------------------------------------------------------------------
// Cột trái: văn bản
// ------------------------------------------------------------------
function TextPane({
  draft,
  editing,
  onEdit,
  onDone,
  onChangeContent,
  onChangeTranslation,
  onAddNote,
  onShowNote,
  library,
  sentence,
}) {
  const { t } = useTranslation()
  const textRef = useRef(null)
  const [selection, setSelection] = useState(null) // { text, start, end }
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [savingSentence, setSavingSentence] = useState(false)
  const content = draft.content
  const isShort = draft.kind === 'short'

  // Bài ngắn là một khối; bài dài chia đoạn, mỗi đoạn một ô bản dịch.
  const paragraphs = useMemo(
    () => (isShort ? (content.trim() ? [{ start: 0, text: content }] : []) : splitParagraphs(content)),
    [isShort, content],
  )

  // Theo dõi vùng bôi đen trong văn bản. Dùng `selectionchange` (thay vì mouseup) để bắt được cả
  // thao tác kéo hai núm chọn trên điện thoại. Bỏ chọn (chạm chỗ khác) KHÔNG xoá thanh hành động
  // ngay — trên điện thoại, chạm vào nút của thanh đó cũng làm mất vùng chọn trước khi nút nhận
  // được lần chạm.
  useEffect(() => {
    if (editing) return
    let timer
    function read() {
      const sel = window.getSelection?.()
      const root = textRef.current
      if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !root) return
      const range = sel.getRangeAt(0)
      if (!root.contains(range.commonAncestorContainer)) return
      // Chỉ nhận vùng chọn bắt đầu trong phần tiếng Anh (không phải trong ô bản dịch).
      const startNode = range.startContainer
      const para = (startNode.nodeType === 1 ? startNode : startNode.parentElement)?.closest('[data-para-start]')
      if (!para || !root.contains(para)) return
      const raw = sel.toString()
      const text = cleanSelection(raw)
      if (!text) return
      const before = document.createRange()
      before.selectNodeContents(para)
      before.setEnd(range.startContainer, range.startOffset)
      const roughStart = Number(para.dataset.paraStart) + before.toString().length
      // Dò lại vị trí thật của đoạn đã làm gọn (bỏ dấu câu/khoảng trắng hai đầu).
      const found = content.toLowerCase().indexOf(text.toLowerCase(), Math.max(0, roughStart - 2))
      const start = found >= 0 && found - roughStart < raw.length + 2 ? found : roughStart
      setSelection({ text, start, end: start + text.length })
    }
    function onChange() {
      clearTimeout(timer)
      timer = setTimeout(read, 120)
    }
    document.addEventListener('selectionchange', onChange)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('selectionchange', onChange)
    }
  }, [editing, content])

  function pick(type) {
    if (!selection) return
    if (onAddNote(type, selection.text, selection)) {
      setSelection(null)
      window.getSelection?.()?.removeAllRanges()
    }
  }

  const noted = useMemo(
    () => new Set(draft.notes.filter((n) => n.type === 'word').map((n) => n.text.toLowerCase())),
    [draft.notes],
  )
  // Bật "Từ mới": liệt kê từ chưa có trong Sổ từ (chưa ghi chú) và gạch chân chúng ngay trong bài.
  const unknownAll = useMemo(() => {
    if (!suggestOpen) return []
    const known = new Set([...library, ...noted])
    return extractCandidates(content, { known, limit: 2000 })
  }, [suggestOpen, content, library, noted])
  const suggestions = unknownAll.slice(0, 40)
  const unknownSet = useMemo(() => new Set(unknownAll.map((c) => c.word)), [unknownAll])

  const rendered = useMemo(
    () =>
      paragraphs.map((p) => ({
        ...p,
        segments: markUnknownWords(highlightSegments(p.text, draft.notes), unknownSet),
      })),
    [paragraphs, draft.notes, unknownSet],
  )

  function addUnknown(paraStart, seg) {
    const start = paraStart + seg.start
    onAddNote('word', seg.text, { example: sentenceAround(content, start, start + seg.text.length) })
  }

  async function saveSentence() {
    setSavingSentence(true)
    try {
      await sentence.onSave()
    } finally {
      setSavingSentence(false)
    }
  }

  if (editing) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 sm:p-4">
        <Label htmlFor="reading-text">{t(`reading:text.label.${draft.kind}`)}</Label>
        <Textarea
          id="reading-text"
          value={content}
          maxLength={MAX_CONTENT[draft.kind]}
          onChange={(e) => onChangeContent(e.target.value)}
          placeholder={t(`reading:text.placeholder.${draft.kind}`)}
          className={cn(
            'min-h-0 resize-none font-serif text-[16px] leading-relaxed',
            isShort ? 'min-h-32' : 'flex-1 max-[720px]:min-h-[50dvh]',
          )}
        />
        <p className="text-xs text-muted-foreground">{t(`reading:text.editHint.${draft.kind}`)}</p>
        <div className="flex justify-end">
          <Button onClick={onDone} disabled={!content.trim()}>
            <Check className="size-4" aria-hidden="true" />
            {t('reading:text.done')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-4">
        <p className="min-w-0 text-xs text-muted-foreground">{t('reading:text.hint')}</p>
        <div className="flex shrink-0 gap-1">
          <Button variant="ghost" size="sm" onClick={() => setSuggestOpen((v) => !v)} aria-expanded={suggestOpen}>
            <Lightbulb className="size-4" aria-hidden="true" />
            {suggestOpen ? t('reading:suggest.hide') : t('reading:suggest.button')}
          </Button>
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <Pencil className="size-4" aria-hidden="true" />
            {t('reading:text.edit')}
          </Button>
        </div>
      </div>

      {suggestOpen && (
        <div className="max-h-40 overflow-y-auto border-b bg-muted/30 px-3 py-2 sm:px-4">
          <p className="mb-2 text-xs text-muted-foreground">
            {suggestions.length ? t('reading:suggest.title') : t('reading:suggest.none')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((c) => (
              <button
                key={c.word}
                type="button"
                onClick={() => onAddNote('word', c.word, { example: c.sentence })}
                className="min-h-8 rounded-full border bg-background px-3 text-sm hover:border-sky-500 hover:bg-sky-50 dark:hover:bg-sky-400/10"
              >
                {c.word}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="@container min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        <div ref={textRef} onPointerDown={() => setSelection(null)} className="space-y-5">
          {rendered.map((p, i) => {
            const translationId = `tr-${i}`
            return (
              <div key={p.start} className={cn('grid gap-2', !isShort && '@2xl:grid-cols-2 @2xl:gap-5')}>
                <div
                  data-para-start={p.start}
                  className="font-serif text-[17px] leading-[1.8] whitespace-pre-wrap break-words selection:bg-primary/30"
                >
                  {p.segments.map((seg) =>
                    seg.note ? (
                      <span
                        key={seg.start}
                        role="button"
                        tabIndex={0}
                        className={cn(
                          '-mx-0.5 cursor-pointer rounded-sm px-0.5 text-inherit',
                          TYPE_STYLE[seg.note.type].mark,
                        )}
                        onClick={() => {
                          if (window.getSelection?.()?.isCollapsed !== false) onShowNote(seg.note.id)
                        }}
                        onKeyDown={(e) => {
                          if (e.key !== 'Enter' && e.key !== ' ') return
                          e.preventDefault()
                          onShowNote(seg.note.id)
                        }}
                        title={`${t(`reading:types.${seg.note.type}`)} — ${t('reading:note.showNote')}`}
                      >
                        {seg.text}
                      </span>
                    ) : seg.unknown ? (
                      <span
                        key={seg.start}
                        role="button"
                        tabIndex={0}
                        className="cursor-pointer underline decoration-amber-500 decoration-dotted decoration-2 underline-offset-4 hover:bg-amber-100/70 dark:hover:bg-amber-400/15"
                        onClick={() => {
                          if (window.getSelection?.()?.isCollapsed !== false) addUnknown(p.start, seg)
                        }}
                        onKeyDown={(e) => {
                          if (e.key !== 'Enter' && e.key !== ' ') return
                          e.preventDefault()
                          addUnknown(p.start, seg)
                        }}
                        title={t('reading:suggest.addWord')}
                      >
                        {seg.text}
                      </span>
                    ) : (
                      <span key={seg.start}>{seg.text}</span>
                    ),
                  )}
                </div>
                {i < MAX_TRANSLATIONS && (
                  <div className="grid gap-1">
                    <Label
                      htmlFor={translationId}
                      className={cn('text-xs text-muted-foreground', !isShort && 'sr-only')}
                    >
                      {isShort ? t('reading:translation.label') : t('reading:translation.paragraph', { n: i + 1 })}
                    </Label>
                    <Textarea
                      id={translationId}
                      rows={isShort ? 3 : Math.min(8, Math.max(2, Math.ceil(p.text.length / 90)))}
                      value={draft.translations[i] ?? ''}
                      maxLength={10_000}
                      onChange={(e) => onChangeTranslation(i, e.target.value)}
                      placeholder={t('reading:translation.placeholder')}
                      className="min-h-16 bg-muted/30 text-[15px] leading-relaxed"
                    />
                  </div>
                )}
              </div>
            )
          })}
          {!isShort && draft.translations.slice(paragraphs.length).some((x) => x?.trim()) && (
            <p className="text-xs text-amber-700 dark:text-amber-400">{t('reading:translation.orphaned')}</p>
          )}
          {sentence && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {sentence.saved ? (
                <span className="inline-flex items-center gap-1 text-xs text-success-text">
                  <Check className="size-3.5" aria-hidden="true" />
                  {t('reading:sentence.saved')}
                </span>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={saveSentence}
                  disabled={savingSentence || sentence.tooLong || !(draft.translations[0] || '').trim()}
                  title={
                    sentence.tooLong
                      ? t('reading:sentence.tooLong')
                      : (draft.translations[0] || '').trim()
                        ? undefined
                        : t('reading:sentence.needTranslation')
                  }
                >
                  <Plus className="size-4" aria-hidden="true" />
                  {t('reading:sentence.save')}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {selection && (
        <div
          // Điện thoại: dính ngay trên thanh điều hướng dưới đáy, để vẫn thấy khi văn bản dài.
          className="flex flex-wrap items-center gap-2 border-t bg-background/95 px-3 py-2 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur max-[720px]:sticky max-[720px]:bottom-[calc(72px_+_env(safe-area-inset-bottom))] max-[720px]:z-10 max-[720px]:rounded-b-xl sm:px-4"
          role="toolbar"
          tabIndex={-1}
          aria-label={t('reading:selection.prompt', { text: selection.text })}
          // Giữ vùng chọn khi bấm nút trên máy tính (mousedown mặc định sẽ bỏ chọn).
          onMouseDown={(e) => e.preventDefault()}
        >
          <p className="w-full min-w-0 truncate text-sm">
            {t('reading:selection.prompt', {
              text: selection.text.length > 60 ? `${selection.text.slice(0, 60)}…` : selection.text,
            })}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {NOTE_TYPES.map((type) => (
              <Button key={type} size="sm" variant="outline" onClick={() => pick(type)} className="gap-1.5">
                <span className={cn('size-2 rounded-full', TYPE_STYLE[type].dot)} aria-hidden="true" />
                {t(`reading:types.${type}`)}
              </Button>
            ))}
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              onClick={() => {
                setSelection(null)
                window.getSelection?.()?.removeAllRanges()
              }}
              aria-label={t('reading:selection.cancel')}
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------------------------
// Cột phải: ghi chú
// ------------------------------------------------------------------
function NotesPane({ notes, library, phraseLibrary, focusNoteId, onUpdate, onRemove, onSave }) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState('all')
  const listRef = useRef(null)

  const counts = useMemo(() => {
    const c = { word: 0, grammar: 0, phrase: 0 }
    for (const n of notes) c[n.type] += 1
    return c
  }, [notes])
  const visible = filter === 'all' ? notes : notes.filter((n) => n.type === filter)

  // Ghi chú vừa thêm / vừa bấm trong văn bản: hiện bộ lọc phù hợp và cuộn tới.
  useEffect(() => {
    if (!focusNoteId) return
    const note = notes.find((n) => n.id === focusNoteId)
    if (note && filter !== 'all' && filter !== note.type) setFilter('all')
    const el = listRef.current?.querySelector(`[data-note-id="${CSS.escape(focusNoteId)}"]`)
    el?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
    // Chỉ chạy khi đổi ghi chú cần chú ý.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNoteId])

  const chip = (id, label) => (
    <button
      key={id}
      type="button"
      onClick={() => setFilter(id)}
      aria-pressed={filter === id}
      className={cn(
        'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors',
        filter === id ? 'border-primary bg-primary/10 text-foreground' : 'text-muted-foreground hover:bg-secondary',
      )}
    >
      {id !== 'all' && <span className={cn('size-2 rounded-full', TYPE_STYLE[id].dot)} aria-hidden="true" />}
      {label}
    </button>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap gap-1.5 border-b px-3 py-2">
        {chip('all', t('reading:filter.all', { count: notes.length }))}
        {NOTE_TYPES.map((type) => chip(type, `${t(`reading:types.${type}`)} (${counts[type]})`))}
      </div>
      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {notes.length === 0 ? (
          <EmptyState title={t('reading:emptyNotes.title')} sub={t('reading:emptyNotes.sub')} />
        ) : visible.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{t('reading:emptyFilter')}</p>
        ) : (
          visible.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              focused={note.id === focusNoteId}
              inLibrary={library.has(note.text.trim().toLowerCase())}
              inPhrases={phraseLibrary?.has(note.text.trim().toLowerCase())}
              onUpdate={onUpdate}
              onRemove={onRemove}
              onSave={onSave}
            />
          ))
        )}
      </div>
    </div>
  )
}

function NoteCard({ note, focused, inLibrary, inPhrases, onUpdate, onRemove, onSave }) {
  const { t } = useTranslation()
  const [saving, setSaving] = useState(null) // null | 'word' | 'phrase'
  const id = note.id
  const hasMeaning = !!note.meaning.trim()
  const savedLabel = note.saved_to
    ? t(note.saved_to.kind === 'word' ? 'reading:note.savedWord' : 'reading:note.savedPhrase')
    : null

  async function save(target) {
    setSaving(target)
    try {
      await onSave(note, target)
    } finally {
      setSaving(null)
    }
  }

  return (
    <article
      data-note-id={id}
      className={cn(
        'space-y-2 rounded-lg border border-l-4 bg-background p-3 transition-shadow',
        TYPE_STYLE[note.type].border,
        focused && 'ring-2 ring-primary/40',
      )}
    >
      <div className="flex items-start gap-2">
        <Input
          aria-label={t(`reading:types.${note.type}`)}
          value={note.text}
          maxLength={500}
          onChange={(e) => onUpdate(id, { text: e.target.value })}
          className="h-9 flex-1 font-semibold"
        />
        <Button
          variant="ghost"
          size="icon"
          className="size-9 shrink-0"
          onClick={() => onRemove(id)}
          aria-label={t('reading:note.remove')}
          title={t('reading:note.remove')}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      </div>
      <Badge variant="outline" className="gap-1.5 font-normal">
        <span className={cn('size-2 rounded-full', TYPE_STYLE[note.type].dot)} aria-hidden="true" />
        {t(`reading:types.${note.type}`)}
      </Badge>
      <div className="grid gap-1">
        <Label htmlFor={`m-${id}`} className="text-xs text-muted-foreground">
          {t('reading:note.meaning')}
        </Label>
        <Input
          id={`m-${id}`}
          value={note.meaning}
          maxLength={1000}
          placeholder={t('reading:note.meaningPlaceholder')}
          onChange={(e) => onUpdate(id, { meaning: e.target.value })}
          className="h-9"
        />
      </div>
      <div className="grid gap-1">
        <Label htmlFor={`x-${id}`} className="text-xs text-muted-foreground">
          {t(`reading:note.explanation.${note.type}`)}
        </Label>
        <Textarea
          id={`x-${id}`}
          rows={note.type === 'grammar' ? 2 : 1}
          value={note.explanation}
          maxLength={2000}
          placeholder={t(`reading:note.explanationPlaceholder.${note.type}`)}
          onChange={(e) => onUpdate(id, { explanation: e.target.value })}
          className="min-h-9 text-sm"
        />
      </div>
      {note.example && (
        <div className="grid gap-1">
          <Label htmlFor={`e-${id}`} className="text-xs text-muted-foreground">
            {t('reading:note.example')}
          </Label>
          <Textarea
            id={`e-${id}`}
            rows={2}
            value={note.example}
            maxLength={2000}
            onChange={(e) => onUpdate(id, { example: e.target.value })}
            className="min-h-9 font-serif text-sm italic"
          />
        </div>
      )}
      {savedLabel ? (
        <div className="flex items-center justify-end pt-1">
          <span className="inline-flex items-center gap-1 text-xs text-success-text">
            <Check className="size-3.5" aria-hidden="true" />
            {savedLabel}
          </span>
        </div>
      ) : (
        <div className="grid gap-1.5 pt-1">
          <p className="text-[11px] text-muted-foreground">{t('reading:note.keepHint')}</p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* Đã có sẵn (cùng chữ) thì bấm là liên kết, không cần nghĩa; tạo mới thì cần nghĩa. */}
            <Button
              size="sm"
              variant="outline"
              onClick={() => save('word')}
              loading={saving === 'word'}
              disabled={!!saving || (!inLibrary && !hasMeaning)}
              title={
                inLibrary ? t('reading:note.alreadyInLibrary') : hasMeaning ? undefined : t('reading:note.needMeaning')
              }
            >
              <Plus className="size-4" aria-hidden="true" />
              {t('reading:note.saveWord')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => save('phrase')}
              loading={saving === 'phrase'}
              disabled={!!saving || (!inPhrases && !hasMeaning)}
              title={hasMeaning || inPhrases ? undefined : t('reading:note.needMeaning')}
            >
              <Plus className="size-4" aria-hidden="true" />
              {t('reading:note.savePhrase')}
            </Button>
          </div>
        </div>
      )}
    </article>
  )
}

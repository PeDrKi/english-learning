import { cn } from '@/lib/utils'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FolderPlus, Globe, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useData } from '../contexts/useData'
import * as readingCollectionsApi from '../api/readingCollectionsApi'
import { useGroups } from '../contexts/useGroups'
import { useConfirm } from '../contexts/useConfirm'
import { canManageDeck } from '../lib/permissions'
import { groupDecksByChapter, sortByName } from '../lib/chapters'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import BackupCard from './BackupCard'
import FollowedDecksCard from './FollowedDecksCard'
import ShareDeckDialog from './ShareDeckDialog'
import { LIMITS } from '../lib/limits'
import { HOVER_ROW, MOTION } from '../lib/motion'

// Giá trị đặc biệt của ô chọn chương trong hộp thoại Sửa chủ đề: tạo chương mới ngay tại chỗ.
const NEW_CHAPTER = '__new__'

// Chương cùng phạm vi với chủ đề: chủ đề cá nhân chỉ vào chương cá nhân, chủ đề nhóm chỉ vào
// chương của đúng nhóm đó (máy chủ cũng chặn y như vậy).
const sameScope = (chapter, groupId) => (chapter.group_id || null) === (groupId || null)

export default function DecksPanel() {
  const { t } = useTranslation()
  // Chủ đề đi kèm bộ bài đọc → nhãn nhỏ "từ bộ bài đọc …". Lỗi tải thì thôi, không hiện nhãn.
  const [collectionByDeck, setCollectionByDeck] = useState(() => new Map())
  useEffect(() => {
    let cancelled = false
    readingCollectionsApi.listCollections().then(({ data }) => {
      if (cancelled || !Array.isArray(data)) return
      setCollectionByDeck(new Map(data.filter((c) => c.deck_id).map((c) => [c.deck_id, c.name])))
    })
    return () => {
      cancelled = true
    }
  }, [])
  const {
    decks,
    chapters = [],
    words,
    createDeck,
    renameDeck,
    deleteDeck,
    setDeckChapter,
    createChapter,
    renameChapter,
    deleteChapter,
  } = useData()
  const { groups, roleByGroupId, isSystemAdmin } = useGroups()
  const confirmDialog = useConfirm()
  const [newName, setNewName] = useState('')
  const [newChapterId, setNewChapterId] = useState('') // chương cho chủ đề sắp tạo ('' = chưa xếp)
  const [editing, setEditing] = useState(null) // chủ đề đang sửa, hoặc null
  const [chapterDialog, setChapterDialog] = useState(null) // { chapter } để đổi tên, { chapter: null } để tạo
  const [creating, setCreating] = useState(false)
  const [sharing, setSharing] = useState(null) // chủ đề cá nhân đang mở hộp thoại chia sẻ cộng đồng

  const groupNameById = new Map(groups.map((g) => [g.id, g.name]))
  const personalDecks = decks.filter((d) => !d.group_id && !d.followed)
  const followedDecks = decks.filter((d) => d.followed) // chủ đề cộng đồng đã lưu — chỉ đọc
  // Chủ đề nhóm của nhóm MÌNH; chủ đề nhóm khác mà mình chỉ lưu từ cộng đồng nằm ở thẻ "Đã lưu".
  const sharedDecks = decks.filter((d) => d.group_id && !d.followed)
  const personalChapters = sortByName(chapters.filter((c) => !c.group_id))
  const sharedChapters = chapters.filter((c) => c.group_id)
  const ctx = { roleByGroupId, isSystemAdmin }
  // Số từ mỗi chủ đề, đếm một lần thay vì lọc cả danh sách từ cho từng dòng.
  const wordCountByDeck = new Map()
  words.forEach((w) => w.deck_id && wordCountByDeck.set(w.deck_id, (wordCountByDeck.get(w.deck_id) || 0) + 1))
  const wordCount = (deckId) => wordCountByDeck.get(deckId) || 0
  // Chương đang chọn sẵn cho chủ đề mới có thể vừa bị xoá — khi đó coi như "Chưa xếp chương".
  const chosenChapterId = personalChapters.some((c) => c.id === newChapterId) ? newChapterId : ''

  async function handleCreate() {
    const name = newName.trim()
    if (!name || creating) return
    setCreating(true)
    try {
      if (chosenChapterId) await createDeck(name, { chapterId: chosenChapterId })
      else await createDeck(name)
      setNewName('')
    } finally {
      setCreating(false)
    }
  }

  // Xoá chủ đề ảnh hưởng tới mọi từ đang thuộc chủ đề đó (dù chỉ chuyển về "Chưa phân loại"
  // chứ không xoá từ), nên cần xác nhận trước — khác với xoá 1 từ đơn lẻ (đã có 5s hoàn tác).
  async function handleDelete(d) {
    const count = wordCount(d.id)
    const text = count > 0 ? t('decks:confirmDelete.textWithWords', { count }) : t('decks:confirmDelete.textEmpty')
    const ok = await confirmDialog(t('decks:confirmDelete.title', { name: d.name }), text, {
      okLabel: t('common:actions.delete'),
      danger: true,
    })
    if (ok) deleteDeck(d)
  }

  async function handleDeleteChapter(chapter, count) {
    const text = count > 0 ? t('decks:chapter.confirmDeleteText', { count }) : t('decks:chapter.confirmDeleteEmpty')
    const ok = await confirmDialog(t('decks:chapter.confirmDeleteTitle', { name: chapter.name }), text, {
      okLabel: t('common:actions.delete'),
      danger: true,
    })
    if (ok) deleteChapter(chapter)
  }

  // Lưu hộp thoại Sửa chủ đề: tạo chương mới nếu cần, rồi đổi tên và/hoặc đổi chương.
  async function handleSaveDeck(deck, { name, chapterId, newChapterName }) {
    let targetChapterId = chapterId || null
    if (chapterId === NEW_CHAPTER) {
      const created = await createChapter(newChapterName, deck.group_id || null)
      if (!created) return
      targetChapterId = created.id
    }
    if (name !== deck.name) await renameDeck(deck.id, name)
    if (targetChapterId !== (deck.chapter_id || null)) await setDeckChapter(deck.id, targetChapterId)
  }

  // Mở hàng "Chờ duyệt" của chủ đề ở trang Khám phá (ExplorePanel đọc ?deck=). Đổi URL rồi phát
  // popstate để useTabRoute chuyển tab như khi bấm Back/Forward.
  function openReview(deckId) {
    window.history.pushState({ tab: 'explore' }, '', `/explore?deck=${deckId}`)
    window.dispatchEvent(new PopStateEvent('popstate', { state: { tab: 'explore' } }))
  }

  function renderDeckRow(d, { showGroupTag }) {
    const count = wordCount(d.id)
    const fromCollection = collectionByDeck.get(d.id)
    const manageable = canManageDeck(d, ctx)
    return (
      <li className={cn('flex items-center gap-3 rounded-lg border bg-secondary/50 p-3', HOVER_ROW)} key={d.id}>
        <span className="size-3 shrink-0 rounded-full" style={{ background: d.color }} />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
          <span className="min-w-0 break-words">{d.name}</span>
          {fromCollection && (
            <Badge variant="outline" className="font-normal">
              {t('reading:collections.deckBadge', { name: fromCollection })}
            </Badge>
          )}
          {d.is_public && (
            <Badge variant="success">{t('community:publicBadge', { count: d.follower_count || 0 })}</Badge>
          )}
          {d.pending_suggestions > 0 && (
            <Badge asChild variant="warning">
              <button type="button" onClick={() => openReview(d.id)}>
                {t('community:review.pendingBadge', { count: d.pending_suggestions })}
              </button>
            </Badge>
          )}
          {showGroupTag && (
            <Badge variant="outline" className="max-w-full justify-start text-muted-foreground">
              <span className="truncate">
                {t('decks:row.groupTag', { name: groupNameById.get(d.group_id) || '…' })}
              </span>
            </Badge>
          )}
        </span>
        <span className="shrink-0 text-[13px] text-muted-foreground">{t('decks:row.wordCount', { count })}</span>
        {manageable && (
          <div className="flex shrink-0 gap-1">
            {/* Chia sẻ cộng đồng: chủ đề cá nhân của mình, hoặc chủ đề nhóm mình là trưởng nhóm. */}
            <Button
              size="icon-sm"
              variant="ghost"
              title={t('community:share.button')}
              aria-label={t('community:share.buttonLabel', { name: d.name })}
              onClick={() => setSharing(d)}
            >
              <Globe aria-hidden="true" />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              title={t('decks:row.rename')}
              aria-label={t('decks:row.renameLabel', { name: d.name })}
              onClick={() => setEditing(d)}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost-destructive"
              title={t('common:actions.delete')}
              aria-label={t('decks:row.deleteLabel', { name: d.name })}
              onClick={() => handleDelete(d)}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        )}
      </li>
    )
  }

  // Danh sách chủ đề xếp theo chương. Chưa có chương nào → danh sách phẳng như trước, không
  // thêm tiêu đề "Chưa xếp chương" thừa cho người không dùng chương.
  function renderDeckList(list, scopeChapters, { showGroupTag }) {
    if (scopeChapters.length === 0) {
      return <ul className={cn('grid gap-2', MOTION.stagger)}>{list.map((d) => renderDeckRow(d, { showGroupTag }))}</ul>
    }
    return (
      <div className="grid gap-4">
        {groupDecksByChapter(list, scopeChapters, { includeEmpty: true }).map(({ chapter, decks: inChapter }) => {
          const manageable = chapter && canManageDeck(chapter, ctx)
          const totalWords = inChapter.reduce((sum, d) => sum + wordCount(d.id), 0)
          return (
            <section key={chapter?.id ?? 'none'} aria-label={chapter ? chapter.name : t('decks:chapter.none')}>
              <div className="mb-2 flex items-center gap-2">
                {/* Tên và số đếm xếp chồng: tên dài xuống dòng gọn, không chen với số đếm trên màn 360px. */}
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold break-words">
                    {chapter ? chapter.name : t('decks:chapter.none')}
                  </h3>
                  <p className="text-[13px] text-muted-foreground">
                    {t('decks:chapter.deckCount', { count: inChapter.length })} ·{' '}
                    {t('decks:row.wordCount', { count: totalWords })}
                  </p>
                </div>
                {manageable && (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      title={t('decks:chapter.renameTitle')}
                      aria-label={t('decks:chapter.renameLabel', { name: chapter.name })}
                      onClick={() => setChapterDialog({ chapter })}
                    >
                      <Pencil aria-hidden="true" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost-destructive"
                      title={t('common:actions.delete')}
                      aria-label={t('decks:chapter.deleteLabel', { name: chapter.name })}
                      onClick={() => handleDeleteChapter(chapter, inChapter.length)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </div>
              {inChapter.length === 0 ? (
                <p className="rounded-lg border border-dashed p-3 text-[13px] text-muted-foreground">
                  {t('decks:chapter.empty')}
                </p>
              ) : (
                <ul className={cn('grid gap-2', MOTION.stagger)}>
                  {inChapter.map((d) => renderDeckRow(d, { showGroupTag }))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    )
  }

  return (
    <>
      <PageHeader title={t('decks:title')} description={t('decks:description')} />
      <div className="grid items-start gap-4 @4xl/main:grid-cols-2">
        <Card>
          <div className="grid gap-2.5">
            <div className="flex gap-2">
              <Input
                type="text"
                className="flex-1"
                aria-label={t('decks:create.label')}
                placeholder={t('decks:create.placeholder')}
                maxLength={LIMITS.deckName}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
              <Button
                onClick={handleCreate}
                loading={creating}
                aria-label={creating ? t('decks:create.busy') : undefined}
              >
                {t('common:actions.create')}
              </Button>
            </div>
            {/* Ô chọn co giãn, nút giữ nguyên bề rộng: cùng một hàng kể cả ở màn 360px. */}
            <div className="flex gap-2">
              {personalChapters.length > 0 && (
                <NativeSelect
                  wrapperClassName="min-w-0 flex-1"
                  className="pr-8"
                  aria-label={t('decks:chapter.field')}
                  value={chosenChapterId}
                  onChange={(e) => setNewChapterId(e.target.value)}
                >
                  <NativeSelectOption value="">{t('decks:chapter.noneShort')}</NativeSelectOption>
                  {personalChapters.map((c) => (
                    <NativeSelectOption key={c.id} value={c.id}>
                      {c.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
              <Button variant="outline" className="shrink-0 px-3" onClick={() => setChapterDialog({ chapter: null })}>
                <FolderPlus aria-hidden="true" />
                {t('decks:chapter.new')}
              </Button>
            </div>
            {personalChapters.length === 0 && personalDecks.length > 0 && (
              <p className="text-[13px] text-muted-foreground">{t('decks:chapter.hint')}</p>
            )}
          </div>

          {personalDecks.length === 0 && personalChapters.length === 0 ? (
            <EmptyState icon="🏷️" title={t('decks:empty.title')} sub={t('decks:empty.sub')} />
          ) : (
            renderDeckList(personalDecks, personalChapters, { showGroupTag: false })
          )}
        </Card>

        {sharedDecks.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle as="h2">{t('decks:shared.title')}</CardTitle>
              <CardDescription>{t('decks:shared.description')}</CardDescription>
            </CardHeader>
            {renderDeckList(sharedDecks, sharedChapters, { showGroupTag: true })}
          </Card>
        )}

        <FollowedDecksCard decks={followedDecks} wordCount={wordCount} />

        <BackupCard />
      </div>

      {sharing && <ShareDeckDialog deck={sharing} onClose={() => setSharing(null)} />}

      {editing && (
        <EditDeckModal
          deck={editing}
          chapters={sortByName(chapters.filter((c) => sameScope(c, editing.group_id)))}
          onClose={() => setEditing(null)}
          onSave={(values) => {
            setEditing(null)
            handleSaveDeck(editing, values)
          }}
        />
      )}

      {chapterDialog && (
        <ChapterNameModal
          chapter={chapterDialog.chapter}
          onClose={() => setChapterDialog(null)}
          onSave={async (name) => {
            const { chapter } = chapterDialog
            setChapterDialog(null)
            if (chapter) renameChapter(chapter.id, name)
            else {
              const created = await createChapter(name)
              // Vừa tạo chương xong thì chọn sẵn nó cho chủ đề tạo tiếp theo — thao tác hay gặp
              // nhất là tạo "Chương 1" rồi gõ liền "Bài 1", "Bài 2"...
              if (created) setNewChapterId(created.id)
            }
          }}
        />
      )}
    </>
  )
}

// Ô nhập tên có chọn sẵn toàn bộ chữ cũ để gõ đè ngay — thay cho việc Radix chỉ focus vào ô đầu tiên.
function selectOnOpen(e, inputRef) {
  e.preventDefault()
  inputRef.current?.focus()
  inputRef.current?.select()
}

function EditDeckModal({ deck, chapters, onClose, onSave }) {
  const { t } = useTranslation()
  const [name, setName] = useState(deck.name)
  const currentChapter = chapters.some((c) => c.id === deck.chapter_id) ? deck.chapter_id : ''
  const [chapterId, setChapterId] = useState(currentChapter)
  const [newChapterName, setNewChapterName] = useState('')
  const inputRef = useRef(null)
  const newChapterRef = useRef(null)

  // Chọn "Tạo chương mới" → đưa con trỏ vào ô tên chương vừa hiện ra.
  useEffect(() => {
    if (chapterId === NEW_CHAPTER) newChapterRef.current?.focus()
  }, [chapterId])

  function handleSubmit(e) {
    e.preventDefault()
    const trimmed = name.trim()
    const newChapter = newChapterName.trim()
    if (chapterId === NEW_CHAPTER && !newChapter) return
    if (!trimmed || (trimmed === deck.name && chapterId === currentChapter)) {
      onClose()
      return
    }
    onSave({ name: trimmed, chapterId, newChapterName: newChapter })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        // Hộp thoại chỉ có tiêu đề, không có đoạn mô tả — báo rõ cho Radix để không cảnh báo thiếu Description.
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => selectOnOpen(e, inputRef)}
      >
        <DialogHeader>
          <DialogTitle>{t('decks:rename.title')}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={handleSubmit}>
          <Field>
            <Label htmlFor="rename-deck-input">{t('decks:rename.name')}</Label>
            <Input
              id="rename-deck-input"
              maxLength={LIMITS.deckName}
              ref={inputRef}
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field>
            <Label htmlFor="deck-chapter-select">{t('decks:chapter.field')}</Label>
            <NativeSelect id="deck-chapter-select" value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
              <NativeSelectOption value="">{t('decks:chapter.none')}</NativeSelectOption>
              {chapters.map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {c.name}
                </NativeSelectOption>
              ))}
              <NativeSelectOption value={NEW_CHAPTER}>{t('decks:chapter.newOption')}</NativeSelectOption>
            </NativeSelect>
          </Field>
          {chapterId === NEW_CHAPTER && (
            <Field>
              <Label htmlFor="deck-new-chapter-input">{t('decks:chapter.newName')}</Label>
              <Input
                id="deck-new-chapter-input"
                maxLength={LIMITS.chapterName}
                type="text"
                required
                ref={newChapterRef}
                placeholder={t('decks:chapter.namePlaceholder')}
                value={newChapterName}
                onChange={(e) => setNewChapterName(e.target.value)}
              />
            </Field>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit">{t('common:actions.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// Tạo chương (chapter = null) hoặc đổi tên chương.
function ChapterNameModal({ chapter, onClose, onSave }) {
  const { t } = useTranslation()
  const [name, setName] = useState(chapter?.name ?? '')
  const inputRef = useRef(null)

  function handleSubmit(e) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || trimmed === chapter?.name) {
      onClose()
      return
    }
    onSave(trimmed)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined} onOpenAutoFocus={(e) => selectOnOpen(e, inputRef)}>
        <DialogHeader>
          <DialogTitle>{chapter ? t('decks:chapter.renameTitle') : t('decks:chapter.createTitle')}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={handleSubmit}>
          <Field>
            <Label htmlFor="chapter-name-input">{t('decks:chapter.name')}</Label>
            <Input
              id="chapter-name-input"
              maxLength={LIMITS.chapterName}
              ref={inputRef}
              type="text"
              required
              placeholder={t('decks:chapter.namePlaceholder')}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit">{chapter ? t('common:actions.save') : t('common:actions.create')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

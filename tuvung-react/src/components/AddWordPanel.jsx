import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Search, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useData } from '../contexts/useData'
import PasteTextPanel from './PasteTextPanel'
import { consumeSharedText, isSingleWord } from '../lib/sharedText'
import { useGroups } from '../contexts/useGroups'
import { useToast } from '../contexts/useToast'
import { useConfirm } from '../contexts/useConfirm'
import { lookupWord as dictLookup } from '../lib/dictionary'
import { parseTagsInput, formatTagsInput, getAllTags } from '../lib/tags'
import BulkAddPanel from './BulkAddPanel'
import DeckOptions from './DeckOptions'
import PageHeader from './PageHeader'
import PosPicker from './PosPicker'
import { LIMITS } from '../lib/limits'
import { sortPos } from '../lib/partsOfSpeech'
import { cn } from '@/lib/utils'

// Lý do tra cứu hỏng (lib/dictionary.js) → câu báo cho người học, mỗi câu nói rõ việc nên làm.
const LOOKUP_ERROR_KEYS = {
  not_found: 'words:lookup.notFound',
  offline: 'words:lookup.offline',
  timeout: 'words:lookup.timeout',
  unavailable: 'words:lookup.unavailable',
}

const EMPTY = {
  word: '',
  meaning: '',
  meaning_en: '',
  example: '',
  ipa: '',
  audio_url: '',
  deck_id: '',
  tagsInput: '',
  pos: [],
}

export default function AddWordPanel({ editingWord, onDoneEditing, onDirtyChange }) {
  const { t } = useTranslation()
  const { decks, chapters, words, addWord, updateWord } = useData()
  const { groups } = useGroups()
  const toast = useToast()
  const confirmDialog = useConfirm()
  // Nội dung được CHIA SẺ từ app khác (Android: Chia sẻ → Từ Vựng, mở /add?text=…). Đọc đúng một
  // lần lúc mount và dọn luôn khỏi URL — xem src/lib/sharedText.js.
  const [shared] = useState(() => (editingWord ? '' : consumeSharedText()))
  const sharedIsWord = shared !== '' && isSingleWord(shared)
  const [mode, setMode] = useState(shared !== '' && !sharedIsWord ? 'paste' : 'single') // single | bulk | paste
  // Hàng chờ từ màn "Dán đoạn văn": lưu xong từ này thì tự nạp từ tiếp theo vào form, thay vì bắt
  // người dùng quay lại chọn tiếp. Mỗi mục: { word, sentence }.
  const [queue, setQueue] = useState([])
  const [form, setForm] = useState(sharedIsWord ? { ...EMPTY, word: shared.trim() } : EMPTY)
  // "Bản sạch" để so sánh xem form đã bị sửa gì chưa — bằng EMPTY khi thêm mới, hoặc bằng
  // đúng dữ liệu gốc của từ khi vừa mở để sửa (nên mới mở sửa mà chưa gõ gì thì không tính là dirty).
  const [formSnapshot, setFormSnapshot] = useState(EMPTY)
  const [bulkDirty, setBulkDirty] = useState(false)
  // Lưu KHOÁ dịch (+ biến) thay vì câu đã dịch, để dòng trạng thái đổi theo khi đổi ngôn ngữ.
  const [lookupStatus, setLookupStatus] = useState(null) // { key, params } | null
  const [lookupBusy, setLookupBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  // Thêm nhanh: mặc định chỉ hiện từ + nghĩa + chủ đề; câu ví dụ, phiên âm, nhãn, phát âm nằm trong
  // mục "Thêm chi tiết" thu gọn. Người bận chỉ cần gõ 2 ô rồi lưu — phần còn lại tra cứu tự điền.
  const [detailsOpen, setDetailsOpen] = useState(false)
  // Từ đã tra gần nhất — để rời ô "Từ" lần nữa với cùng từ không tra lại.
  const [lookedUpWord, setLookedUpWord] = useState('')
  const wordInputRef = useRef(null)
  const lookupButtonRef = useRef(null)

  const existingTags = getAllTags(words)

  // Nạp dữ liệu từ đang sửa vào form ngay trong lúc render khi `editingWord` vừa đổi —
  // đây là suy ra state từ prop nên làm lúc render (theo khuyến nghị của React), tránh 1
  // khung hình hiện form cũ/trống trước khi effect kịp chạy.
  //
  // QUAN TRỌNG: khởi tạo prevEditingWord = null (KHÔNG phải = editingWord). AddWordPanel bị
  // unmount/remount mỗi lần chuyển tab (do <div key={activeTab}> ở AppShell), nên khi bấm
  // "Sửa" từ tab Từ vựng, component này mount lần đầu với editingWord đã có sẵn giá trị ngay
  // từ render đầu tiên — không phải đổi từ null -> có giá trị trong lúc đã mount. Nếu khởi tạo
  // prevEditingWord = editingWord thì 2 giá trị này trùng nhau ngay từ đầu, điều kiện
  // "editingWord !== prevEditingWord" luôn false ở lần render đầu tiên, và form sẽ không bao
  // giờ được nạp dữ liệu — tiêu đề/toast báo "Đang sửa ..." nhưng các trường vẫn trống trơn.
  const [prevEditingWord, setPrevEditingWord] = useState(null)
  if (editingWord && editingWord !== prevEditingWord) {
    setPrevEditingWord(editingWord)
    const loaded = {
      word: editingWord.word || '',
      meaning: editingWord.meaning || '',
      meaning_en: editingWord.meaning_en || '',
      example: editingWord.example || '',
      ipa: editingWord.ipa || '',
      audio_url: editingWord.audio_url || '',
      deck_id: editingWord.deck_id || '',
      tagsInput: formatTagsInput(editingWord.tags),
      pos: editingWord.pos || [],
    }
    setForm(loaded)
    setFormSnapshot(loaded)
    setDetailsOpen(true)
    setLookedUpWord(loaded.word.trim())
  } else if (editingWord !== prevEditingWord) {
    setPrevEditingWord(editingWord)
  }

  // Thông báo "đang sửa" là 1 side-effect thật sự (gọi ra ngoài, không phải cập nhật state),
  // nên vẫn cần useEffect riêng cho việc này.
  useEffect(() => {
    if (editingWord) toast(t('words:form.toast.editing', { word: editingWord.word }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingWord])

  // Báo lên component cha khi có nội dung chưa lưu (form đơn hoặc dán hàng loạt), để cha có
  // thể hỏi xác nhận trước khi cho rời tab này — tránh mất trắng nội dung đang gõ dở.
  const singleDirty = JSON.stringify(form) !== JSON.stringify(formSnapshot)

  useEffect(() => {
    onDirtyChange?.(singleDirty || bulkDirty)
  }, [singleDirty, bulkDirty, onDirtyChange])

  // Đổi giữa "Thêm từng từ" / "Thêm hàng loạt" sẽ unmount BulkAddPanel, xoá mất nội dung
  // đã dán nếu chưa lưu — nên cần hỏi xác nhận trước khi chuyển đi lúc đang dirty.
  async function handleModeChange(next) {
    if (next === mode) return
    if (mode === 'bulk' && bulkDirty) {
      const ok = await confirmDialog(t('words:form.confirmSwitchMode.title'), t('words:form.confirmSwitchMode.text'), {
        okLabel: t('words:form.confirmSwitchMode.ok'),
      })
      if (!ok) return
      setBulkDirty(false)
    }
    // Rời khỏi form nhập từng từ thì bỏ hàng chờ — giữ lại sẽ gây bất ngờ khi quay lại sau.
    if (next !== 'single') setQueue([])
    setMode(next)
  }

  // Nạp 1 từ trong hàng chờ vào form: giữ nguyên chủ đề đang chọn (cả đoạn thường cùng chủ đề),
  // lấy câu chứa từ làm ví dụ, phần nghĩa để trống cho người học tự gõ.
  function loadCandidate(candidate, deckId) {
    const next = { ...EMPTY, word: candidate.word, example: candidate.sentence, deck_id: deckId ?? form.deck_id }
    setForm(next)
    setFormSnapshot(next)
    setLookupStatus(null)
    setLookedUpWord('')
    // Câu chứa từ là ngữ cảnh để đoán nghĩa — mở sẵn cho thấy.
    if (candidate.sentence) setDetailsOpen(true)
  }

  function startQueue(candidates) {
    if (candidates.length === 0) return
    const [first, ...rest] = candidates
    setQueue(rest)
    setMode('single')
    loadCandidate(first, '')
  }

  function skipCurrent() {
    const [next, ...rest] = queue
    setQueue(rest)
    if (next) loadCandidate(next)
    else resetForm()
  }

  function setField(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function addExistingTag(tag) {
    const current = parseTagsInput(form.tagsInput)
    if (current.some((x) => x.toLowerCase() === tag.toLowerCase())) return
    setField('tagsInput', formatTagsInput([...current, tag]))
  }

  async function handleLookup() {
    const word = form.word.trim()
    if (!word) {
      setLookupStatus({ key: 'words:lookup.emptyWord' })
      return
    }
    setLookupStatus({ key: 'words:lookup.searching' })
    setLookedUpWord(word)
    setLookupBusy(true)
    try {
      const r = await dictLookup(word)
      // Đọc kết quả ngay trong try (không để trong hàm cập nhật state) — dữ liệu lạ thì rơi vào catch.
      const { ipa, example, audioUrl, pos, englishDefinition } = r
      setForm((f) => ({
        ...f,
        ipa: ipa || f.ipa,
        example: example || f.example,
        audio_url: audioUrl || f.audio_url,
        // Chỉ điền từ loại khi người học chưa tự chọn — không ghi đè lựa chọn của họ.
        pos: f.pos.length === 0 && pos?.length ? pos : f.pos,
        // Định nghĩa Anh–Anh tra được điền vào ô "Nghĩa tiếng Anh" nếu ô đang trống.
        meaning_en: f.meaning_en.trim() ? f.meaning_en : englishDefinition || f.meaning_en,
      }))
      setLookupStatus({ key: 'words:lookup.found', params: { word: r.word } })
    } catch (err) {
      setLookupStatus({ key: LOOKUP_ERROR_KEYS[err?.reason] || 'words:lookup.unavailable', error: true })
    } finally {
      setLookupBusy(false)
    }
  }

  // Rời ô "Từ" là tự tra luôn (phiên âm, ví dụ, phát âm, gợi ý nghĩa tiếng Anh) — đỡ một lần bấm.
  // Bỏ qua khi đang sửa từ cũ, khi focus chuyển sang chính nút Tra cứu (nút tự tra), hoặc từ này
  // vừa tra rồi.
  function handleWordBlur(e) {
    if (editingWord || lookupBusy) return
    if (e.relatedTarget && e.relatedTarget === lookupButtonRef.current) return
    const word = form.word.trim()
    if (!word || word === lookedUpWord) return
    handleLookup()
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (saving) return // chặn bấm đúp khi lệnh trước còn đang chờ mạng
    const payload = {
      word: form.word.trim(),
      meaning: form.meaning.trim(),
      meaning_en: form.meaning_en.trim(),
      example: form.example.trim(),
      ipa: form.ipa.trim(),
      audio_url: form.audio_url.trim(),
      deck_id: form.deck_id || null,
      tags: parseTagsInput(form.tagsInput),
      pos: sortPos(form.pos),
    }
    if (!payload.word || !payload.meaning) {
      toast(t('words:form.toast.missingFields'), 'error')
      return
    }

    setSaving(true)
    try {
      if (editingWord) {
        const result = await updateWord(editingWord.id, payload)
        // Lưu thất bại (mất mạng, lỗi server...): updateWord đã tự hiện toast lỗi — giữ nguyên
        // form và trạng thái đang sửa để người dùng thử lại, thay vì âm thầm xoá sạch nội dung
        // vừa gõ và thoát khỏi chế độ sửa như thể đã lưu thành công.
        if (!result?.ok) return
        toast(t('words:form.toast.updated', { word: payload.word }), 'success')
        onDoneEditing()
      } else {
        // Trùng từ: trước đây thêm "apple" hai lần đều lọt, không một lời cảnh báo — hai mục y
        // hệt nhau làm bẩn phiên học và cả đáp án nhiễu của Quiz, mà người dùng chỉ phát hiện ra
        // sau vài tuần. So khớp không phân biệt hoa/thường như lúc nhập từ file.
        const existing = words.find((w) => w.word.trim().toLowerCase() === payload.word.toLowerCase())
        if (existing) {
          const stillAdd = await confirmDialog(
            t('words:form.duplicate.title', { word: existing.word }),
            t('words:form.duplicate.text', { meaning: existing.meaning }),
            { okLabel: t('words:form.duplicate.confirm') },
          )
          if (!stillAdd) return
        }
        const saved = await addWord(payload)
        // Tương tự: thêm mới thất bại thì giữ nguyên form đã gõ để thử lại.
        if (!saved) return
        // Còn từ trong hàng chờ (đến từ màn "Dán đoạn văn") → nạp luôn từ kế tiếp.
        if (queue.length > 0) {
          const [next, ...rest] = queue
          setQueue(rest)
          loadCandidate(next)
          return
        }
      }
      resetForm()
    } finally {
      setSaving(false)
    }
  }

  function resetForm() {
    // Thêm liền nhiều từ thường cùng một chủ đề → giữ chủ đề vừa chọn, đưa con trỏ về ô "Từ" để gõ
    // tiếp ngay. Thoát chế độ sửa thì về form trống hẳn.
    const next = editingWord ? EMPTY : { ...EMPTY, deck_id: form.deck_id }
    setForm(next)
    setFormSnapshot(next)
    setLookupStatus(null)
    setLookedUpWord('')
    setDetailsOpen(false)
    if (editingWord) onDoneEditing()
    else wordInputRef.current?.focus()
  }

  const detailsFilled = [form.example, form.ipa, form.tagsInput, form.audio_url].filter((v) => v.trim() !== '').length

  return (
    // Cả trang (tiêu đề, tab, khung nhập) là 1 cột rộng tối đa 720px, căn giữa vùng nội dung.
    <div className="mx-auto w-full max-w-[720px]">
      <PageHeader
        title={editingWord ? t('words:form.titleEdit') : t('words:form.titleAdd')}
        description={t(`words:form.description.${editingWord ? 'single' : mode}`)}
      />

      {/* Luôn dựng Tabs (kể cả khi đang sửa, lúc đó chỉ ẩn hàng tab) để form không bị remount —
          và mất focus — khi vào/ra chế độ sửa. */}
      {/* activationMode="manual": đổi tab có thể phải hỏi xác nhận (đang dán dở) — chỉ đổi khi bấm/Enter,
          không đổi theo focus (tránh hỏi 2 lần). */}
      <Tabs value={editingWord ? 'single' : mode} onValueChange={handleModeChange} activationMode="manual">
        {/* 3 tab chữ tiếng Việt không vừa 1 hàng ở 360–390px → cho chữ nhỏ lại và nới giới hạn
            rộng, thay vì để tab đầu bị cắt mất chữ. */}
        {!editingWord && (
          <TabsList className="w-full max-w-[460px] text-[13px] min-[400px]:text-sm">
            <TabsTrigger value="single">{t('words:form.tabSingle')}</TabsTrigger>
            <TabsTrigger value="bulk">{t('words:form.tabBulk')}</TabsTrigger>
            <TabsTrigger value="paste">{t('words:form.tabPaste')}</TabsTrigger>
          </TabsList>
        )}

        <TabsContent value="bulk">
          <BulkAddPanel onDirtyChange={setBulkDirty} />
        </TabsContent>

        <TabsContent value="paste">
          <PasteTextPanel onStart={startQueue} initialText={sharedIsWord ? '' : shared} />
        </TabsContent>

        <TabsContent value="single">
          {queue.length > 0 && (
            <div className="mb-3 flex max-w-[720px] flex-wrap items-center justify-between gap-2 rounded-lg border bg-secondary px-3.5 py-2.5 text-sm">
              <span>{t('words:paste.queueLeft', { count: queue.length })}</span>
              <Button variant="ghost" size="sm" onClick={skipCurrent}>
                {t('words:paste.skip')}
              </Button>
            </div>
          )}
          <Card className="max-w-[720px]">
            <form className="grid gap-4" onSubmit={handleSubmit}>
              <div className="grid gap-2">
                <div className="flex items-end gap-2.5">
                  <Field className="min-w-0 flex-1">
                    <Label htmlFor="aw-word">{t('words:form.word')}</Label>
                    <Input
                      ref={wordInputRef}
                      id="aw-word"
                      maxLength={LIMITS.word}
                      type="text"
                      required
                      autoComplete="off"
                      placeholder={t('words:form.wordPlaceholder')}
                      value={form.word}
                      onChange={(e) => setField('word', e.target.value)}
                      onBlur={handleWordBlur}
                    />
                  </Field>
                  <Button ref={lookupButtonRef} variant="outline" disabled={lookupBusy} onClick={handleLookup}>
                    <Search aria-hidden="true" />
                    {t('words:form.lookup')}
                  </Button>
                </div>
                {/* min-h: giữ sẵn chỗ cho dòng trạng thái để form không giật khi kết quả tra cứu hiện ra. */}
                <div
                  role="status"
                  className={cn(
                    'min-h-4 text-[13px]',
                    lookupStatus?.error ? 'text-destructive' : 'text-muted-foreground',
                  )}
                >
                  {lookupStatus ? t(lookupStatus.key, lookupStatus.params) : ''}
                </div>
              </div>

              <Field>
                <Label htmlFor="aw-meaning">{t('words:form.meaning')}</Label>
                <Textarea
                  id="aw-meaning"
                  maxLength={LIMITS.meaning}
                  required
                  placeholder={t('words:form.meaningPlaceholder')}
                  value={form.meaning}
                  onChange={(e) => setField('meaning', e.target.value)}
                />
              </Field>
              <Field>
                <Label htmlFor="aw-meaning-en">{t('words:form.meaningEn')}</Label>
                <Textarea
                  id="aw-meaning-en"
                  lang="en"
                  maxLength={LIMITS.meaningEn}
                  placeholder={t('words:form.meaningEnPlaceholder')}
                  value={form.meaning_en}
                  onChange={(e) => setField('meaning_en', e.target.value)}
                />
              </Field>
              <PosPicker value={form.pos} onChange={(next) => setField('pos', next)} />
              <Field>
                <Label htmlFor="aw-deck">{t('words:form.deck')}</Label>
                <NativeSelect id="aw-deck" value={form.deck_id} onChange={(e) => setField('deck_id', e.target.value)}>
                  <DeckOptions decks={decks} chapters={chapters} groups={groups} />
                </NativeSelect>
              </Field>

              {form.audio_url && (
                <div>
                  <Button variant="outline" size="sm" onClick={() => new Audio(form.audio_url).play()}>
                    <Volume2 aria-hidden="true" />
                    {t('words:form.playAudio')}
                  </Button>
                </div>
              )}

              {/* Các ô vẫn luôn được dựng (chỉ ẩn khi thu gọn) để tra cứu điền vào được và label vẫn gắn đúng ô. */}
              <details
                className="group rounded-lg border"
                open={detailsOpen}
                onToggle={(e) => setDetailsOpen(e.currentTarget.open)}
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">
                    {t('words:form.moreDetails')}
                    {detailsFilled > 0 && (
                      <span className="ml-1.5 font-normal text-muted-foreground">
                        · {t('words:form.detailsFilled', { count: detailsFilled })}
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </summary>
                <div className="grid gap-4 px-3.5 pb-3.5">
                  <Field>
                    <Label htmlFor="aw-example">{t('words:form.example')}</Label>
                    <Textarea
                      id="aw-example"
                      maxLength={LIMITS.example}
                      placeholder={t('words:form.examplePlaceholder')}
                      value={form.example}
                      onChange={(e) => setField('example', e.target.value)}
                    />
                  </Field>
                  <Field>
                    <Label htmlFor="aw-ipa">{t('words:form.ipa')}</Label>
                    <Input
                      id="aw-ipa"
                      className="font-mono"
                      maxLength={LIMITS.ipa}
                      type="text"
                      placeholder="/rɪˈzɪljənt/"
                      value={form.ipa}
                      onChange={(e) => setField('ipa', e.target.value)}
                    />
                  </Field>
                  <Field>
                    <Label htmlFor="aw-tags">{t('words:form.tags')}</Label>
                    <Input
                      id="aw-tags"
                      type="text"
                      placeholder={t('words:form.tagsPlaceholder')}
                      value={form.tagsInput}
                      onChange={(e) => setField('tagsInput', e.target.value)}
                    />
                    {existingTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {existingTags.map((tag) => (
                          <Button
                            key={tag}
                            variant="outline"
                            size="sm"
                            className="rounded-full text-muted-foreground hover:text-gold-text"
                            onClick={() => addExistingTag(tag)}
                          >
                            + {tag}
                          </Button>
                        ))}
                      </div>
                    )}
                  </Field>
                </div>
              </details>
              <div className="grid gap-2">
                <Button type="submit" size="lg" className="w-full" loading={saving}>
                  {editingWord ? t('words:form.submitEdit') : t('words:form.submitAdd')}
                </Button>
                {editingWord && (
                  <Button variant="ghost" className="w-full" onClick={resetForm}>
                    {t('words:form.cancelEdit')}
                  </Button>
                )}
              </div>
            </form>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

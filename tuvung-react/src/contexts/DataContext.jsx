import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as decksApi from '../api/decksApi'
import * as chaptersApi from '../api/chaptersApi'
import * as wordsApi from '../api/wordsApi'
import * as progressApi from '../api/progressApi'
import * as reviewLogApi from '../api/reviewLogApi'
import { useAuth } from './useAuth'
import { useToast } from './useToast'
import { useSettings } from './useSettings'
import { reviewSignals } from '../lib/reviewSignals'
import { DataContext, UNDO_WINDOW_MS } from './useData'
import { useOutbox } from '../hooks/useOutbox'
import { offlineGet, offlineSet, snapshotKey } from '../lib/offlineStore'
import {
  applyPendingCollocationProgress,
  applyPendingPhraseProgress,
  applyPendingProgress,
  isNetworkError,
} from '../lib/outbox'
import { dateKey } from '../lib/stats'
import i18n from '../i18n'

// Múi giờ của máy người học — gửi lên để máy chủ cắt ngày theo giờ địa phương khi gộp nhật ký ôn.
// Trình duyệt quá cũ không có Intl thì bỏ qua, máy chủ dùng UTC.
function localTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return undefined
  }
}
import { apiErrorMessage } from '../lib/apiErrors'
import {
  BULK_DECKS_CHUNK,
  BULK_WORDS_CHUNK,
  LIMITS,
  chunk,
  sanitizeAudioUrl,
  sanitizeTags,
  wordRowFitsLimits,
} from '../lib/limits'
import { sanitizePos } from '../lib/partsOfSpeech'

// ---- Học khi mất mạng (xem thêm lib/offlineStore.js, lib/outbox.js) ----
// • Sau mỗi lần tải được từ máy chủ, và sau mỗi thay đổi, 1 BẢN SAO chủ đề/từ/nhật ký được lưu
//   trên máy. Mở app lúc không có mạng → hiện bản sao đó.
// • Kết quả học (tiến trình SRS/quiz + nhật ký ôn) không gửi được vì mất mạng → vào HÀNG ĐỢI
//   lưu trên máy, tự gửi lại khi có mạng. Các thao tác khác (thêm/sửa/xoá từ, chủ đề...) vẫn
//   cần mạng và báo lỗi như cũ.
const SNAPSHOT_SAVE_DELAY_MS = 800 // gom nhiều thay đổi liên tiếp (chấm thẻ nhanh) thành 1 lần ghi
const SYNC_RETRY_MS = 30_000 // còn kết quả chờ gửi → thử lại định kỳ (phòng khi không có sự kiện "online")

const DECK_COLORS = ['#C9A15E', '#6FA98A', '#7A93C9', '#C1666B', '#B08BC9', '#6FB6C9', '#C9925E']

// Các trường tiến trình học (SRS 2 chiều + thống kê quiz) — từ migration-word-progress.sql sống
// ở bảng `word_progress` riêng, không còn ở `words` nữa. Mọi trường khác trong payload của
// updateWord() được coi là nội dung từ (word/meaning/example/.../tags) và ghi vào `words`.
const PROGRESS_FIELDS = [
  'ease_factor',
  'stability', // trạng thái trí nhớ FSRS (migration 012) — null: thẻ mới hoặc thẻ từ thời SM-2
  'difficulty',
  'interval_days',
  'repetitions',
  'due_at',
  'last_reviewed_at',
  'ease_factor_rev',
  'stability_rev',
  'difficulty_rev',
  'interval_days_rev',
  'repetitions_rev',
  'due_at_rev',
  'last_reviewed_at_rev',
  'quiz_correct',
  'quiz_wrong',
  'lapses', // số lần chấm "Quên" — chỉ tăng, xem src/lib/leech.js
]
const PROGRESS_FIELD_SET = new Set(PROGRESS_FIELDS)

// Tiến trình mặc định cho 1 từ mới — khớp với default của bảng word_progress (xem
// tuvung-api/migrations/001_init.sql). Trigger `handle_new_word` ở server tự tạo dòng tiến
// trình thật khi thêm từ, nhưng POST /words chỉ trả về dòng `words` — nên cần tự ghép object này vào state cục bộ để UI có ngay due_at/...
// mà không cần load lại từ server.
function defaultProgress() {
  const now = new Date().toISOString()
  return {
    ease_factor: 2.5,
    stability: null,
    difficulty: null,
    interval_days: 0,
    repetitions: 0,
    due_at: now,
    last_reviewed_at: null,
    ease_factor_rev: 2.5,
    stability_rev: null,
    difficulty_rev: null,
    interval_days_rev: 0,
    repetitions_rev: 0,
    due_at_rev: now,
    last_reviewed_at_rev: null,
    quiz_correct: 0,
    quiz_wrong: 0,
    lapses: 0,
    // Số lần học — máy chủ tự đếm khi ghi nhật ký ôn (không gửi lên qua /progress), xem logReview.
    study_count: 0,
  }
}

// Điền giá trị mặc định cho các cột tiến trình đang trống trong 1 dòng từ máy chủ trả về.
// `null` ở đây nghĩa là "chưa có dòng word_progress của mình cho từ này" (từ của người khác trong
// chủ đề nhóm), không phải "giá trị thật bằng null" — trừ last_reviewed_at/last_reviewed_at_rev,
// mà mặc định cũng là null nên điền hay không cũng như nhau.
function withProgressDefaults(word) {
  const defaults = defaultProgress()
  const out = { ...defaults, ...word }
  PROGRESS_FIELDS.forEach((k) => {
    if (out[k] === null || out[k] === undefined) out[k] = defaults[k]
  })
  return out
}

export function DataProvider({ children }) {
  const { user } = useAuth()
  // useSettings có thể vắng trong vài bài test dựng DataProvider trần — coi như đang bật.
  const personalizationEnabled = useSettings()?.settings?.personalizationEnabled ?? true
  const toast = useToast()
  const [decks, setDecks] = useState([])
  // Chương: gom nhiều chủ đề (bài) thành một cụm. Chủ đề trỏ tới chương qua deck.chapter_id.
  const [chapters, setChapters] = useState([])
  const [words, setWords] = useState([])
  // reviewLog: từng lượt ôn của RIÊNG HÔM NAY (cần word_id cho giới hạn thẻ mỗi ngày).
  // reviewDays: số lượt theo từng ngày trong 90 ngày, máy chủ gộp sẵn — dùng cho chuỗi ngày học
  // và biểu đồ hoạt động. Xem src/api/reviewLogApi.js.
  const [reviewLog, setReviewLog] = useState([])
  const [reviewDays, setReviewDays] = useState([])
  // Còn đang tải thêm trang từ vựng hay không, và đã nhận được bao nhiêu từ — để màn Học biết khi
  // nào dựng được phiên học đầy đủ, và để hiện tiến độ thay vì một màn chờ câm.
  const [wordsLoading, setWordsLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  // Lỗi tải lần đầu mà KHÔNG có gì để hiện (không bản sao trên máy, chưa có trang từ nào) → AppShell
  // hiện trang lỗi có nút Thử lại, thay vì màn "tài khoản trống" gây hiểu nhầm là mất hết từ.
  const [loadError, setLoadError] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null) // { type: 'word'|'deck', item, expiresAt } — mục gần nhất, hiện trên UndoBar
  // Danh sách các mục đang chờ xoá thật, MỖI mục có timer riêng — nếu xoá liên tiếp nhiều
  // mục trong vòng chưa tới 5 giây, mục cũ vẫn được hưởng trọn thời gian hoàn tác của nó
  // thay vì bị "chốt xoá" ngay khi có mục mới. UndoBar chỉ hiển thị/hoàn tác được mục gần nhất,
  // nhưng các mục cũ hơn vẫn tự xoá đúng hạn của chúng, không bị rút ngắn.
  const pendingQueueRef = useRef([]) // [{ type, item, timeoutId }]

  // Chỉ lưu bản sao khi state đang chứa dữ liệu THẬT (từ máy chủ hoặc từ bản sao cũ) — nếu lần
  // tải lỗi giữa chừng, state rỗng không được phép ghi đè bản sao tốt đang có.
  const dataValidRef = useRef(false)
  const userId = user?.id ?? null
  // Trạng thái kết nối + hàng đợi kết quả học chưa gửi được — tách riêng ở hooks/useOutbox.js.
  const {
    offline,
    offlineRef,
    markOffline,
    pendingSyncCount,
    outboxRef,
    loadOutbox,
    flushOutbox,
    queueProgress,
    queuePhraseProgress,
    queueCollocationProgress,
    queueReview,
    resetOutbox,
  } = useOutbox()

  const refreshAll = useCallback(async () => {
    const uid = userId
    if (!uid) return
    await loadOutbox(uid)

    // Vẽ NGAY bằng bản sao trên máy, rồi mới gọi máy chủ ở nền.
    //
    // Người học mở app trong lúc rảnh vài phút; bắt họ nhìn màn chờ cho tới khi tải xong toàn bộ từ
    // là tốn đúng quãng thời gian đó. Đo trên tài khoản 5000 từ, mạng 4G chậm: chờ máy chủ xong mất
    // 2,5 giây, còn vẽ từ bản sao chỉ 0,63 giây. Dữ liệu mới về sẽ thay vào bên dưới.
    //
    // Chỉ làm ở LẦN tải đầu của mỗi tài khoản (`!dataValidRef.current`): những lần gọi refreshAll
    // sau đó (có mạng lại, đồng bộ xong) đang hiện dữ liệu mới hơn, đè bản sao cũ vào sẽ nhấp nháy
    // ngược. Hàng đợi kết quả chưa gửi được đè lên trên, y như nhánh mất mạng bên dưới.
    let paintedFromSnapshot = false
    if (!dataValidRef.current) {
      const snapshot = await offlineGet(snapshotKey(uid))
      if (snapshot?.words?.length) {
        paintedFromSnapshot = true
        setDecks(snapshot.decks || [])
        setChapters(snapshot.chapters || [])
        setWords(applyPendingProgress(snapshot.words, outboxRef.current))
        setReviewLog(snapshot.reviewLog || [])
        setReviewDays(snapshot.reviewDays || [])
        dataValidRef.current = true
        setLoaded(true)
      }
    }

    // Gửi kết quả học còn chờ TRƯỚC khi tải, để dữ liệu tải về đã gồm các kết quả đó.
    const synced = await flushOutbox()

    const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString() // 90 ngày gần nhất là đủ cho thống kê
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)

    // Vẽ dần theo từng trang từ vựng thay vì đợi tải hết.
    //
    // Hạn mức là 20.000 từ, tức tối đa 20 trang gọi nối đuôi nhau; đo trên 4G chậm, chờ đủ mất
    // 11,4 giây màn hình chờ. Với trang đầu tiên (1000 từ mới nhất) thì danh sách, tìm kiếm, chủ
    // đề... đã dùng được ngay; riêng màn Học đợi tải xong mới dựng phiên, vì phải thấy đủ từ mới
    // biết từ nào đến hạn (xem StudyPanel).
    let firstPagePainted = false
    const onWordsPage = (items, { done }) => {
      // Đã vẽ bằng bản sao trên máy thì không đụng gì: bản sao vốn ĐẦY ĐỦ, thay nó bằng dữ liệu
      // dở dang sẽ làm danh sách ngắn lại rồi dài ra, và màn Học phải chờ lại từ đầu.
      if (paintedFromSnapshot) return
      if (done || firstPagePainted) return
      // CHỈ vẽ một lần, ở trang đầu. Vẽ lại sau mỗi trang nghe thì mượt hơn, nhưng mỗi lần
      // setWords là một lần React dựng lại toàn bộ cây với mảng ngày càng to — đo trên tài khoản
      // 20.000 từ, CPU chậm 4 lần: vẽ dần kiểu đó khiến thẻ đầu tiên mất 97 GIÂY, tệ hơn hẳn so
      // với chờ một lần. Một lần vẽ sớm là đủ để app dùng được ngay (0,7 giây).
      firstPagePainted = true
      setWords(applyPendingProgress(items.map(withProgressDefaults), outboxRef.current))
      setWordsLoading(true)
      setLoaded(true)
    }
    // GET /words trả kèm luôn tiến trình học của mình — trước đây phải gọi thêm GET /progress rồi
    // tự ghép theo word_id, tức hai danh sách phân trang chạy song song và gấp đôi số lượt đi-về
    // trên mạng điện thoại.
    const [decksRes, wordsRes, logRes, daysRes, chaptersRes] = await Promise.all([
      decksApi.listDecks(),
      wordsApi.listWords(onWordsPage),
      reviewLogApi.listRecentReviewLog(startOfToday.toISOString()),
      reviewLogApi.listReviewDays(since, localTimeZone()),
      chaptersApi.listChapters(),
    ])

    setWordsLoading(false)

    // Không kết nối được máy chủ → dùng bản sao lưu trên máy (nếu có) thay vì báo lỗi.
    if ([decksRes, wordsRes].some((r) => isNetworkError(r.error))) {
      const snapshot = await offlineGet(snapshotKey(uid))
      if (snapshot) {
        setDecks(snapshot.decks || [])
        setChapters(snapshot.chapters || [])
        // Bản sao đã gồm các kết quả học lúc mất mạng (lưu lại sau mỗi lần chấm thẻ); đè thêm
        // hàng đợi cho chắc, phòng khi app bị đóng trước lúc bản sao kịp ghi.
        setWords(applyPendingProgress(snapshot.words || [], outboxRef.current))
        setReviewLog(snapshot.reviewLog || [])
        setReviewDays(snapshot.reviewDays || [])
        dataValidRef.current = true
        markOffline(true)
        setLoaded(true)
        return
      }
    }

    const blockingError = decksRes.error || wordsRes.error
    if (blockingError && !dataValidRef.current && !firstPagePainted) {
      setLoadError(blockingError)
      setLoaded(true)
      return
    }
    setLoadError(null)

    if (decksRes.error) toast(i18n.t('data:load.decksFailed', { message: apiErrorMessage(decksRes.error) }), 'error')
    else setDecks(decksRes.data || [])
    if (wordsRes.error) toast(i18n.t('data:load.wordsFailed', { message: apiErrorMessage(wordsRes.error) }), 'error')
    else {
      // Từ của NGƯỜI KHÁC (thấy qua chủ đề chung của nhóm) không có dòng tiến trình của mình nên
      // các cột đó về null → điền giá trị mặc định, giữ nguyên hình dạng phẳng mà
      // StudyPanel/QuizPanel/SpellingPanel/StatsPanel/srs.js/stats.js đang kỳ vọng.
      // Sau cùng đè các kết quả học còn chờ gửi (nếu lần gửi ở trên chưa xong).
      const merged = (wordsRes.data || []).map(withProgressDefaults)
      setWords(applyPendingProgress(merged, outboxRef.current))
      if (!decksRes.error) {
        dataValidRef.current = true
        markOffline(!synced && outboxRef.current.length > 0)
      }
    }
    // Lỗi tải nhật ký chỉ ảnh hưởng thống kê — bỏ qua lặng lẽ.
    if (!logRes.error) setReviewLog(logRes.data || [])
    if (!daysRes.error) setReviewDays(daysRes.data || [])
    // Lỗi tải chương không chặn app: chủ đề vẫn hiện, chỉ là chưa gom theo chương.
    if (!chaptersRes.error) setChapters(chaptersRes.data || [])
    setLoaded(true)
    // toast ổn định suốt vòng đời app (useCallback trong ToastContext).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, loadOutbox, flushOutbox, markOffline])

  useEffect(() => {
    if (user) refreshAll()
    else {
      setDecks([])
      setChapters([])
      setWords([])
      setReviewLog([])
      setReviewDays([])
      setLoaded(false)
      setLoadError(null)
      dataValidRef.current = false
      resetOutbox()
    }
    // Chỉ chạy lại khi ĐỔI người dùng (user.id) — object `user` mới sau mỗi lần refresh token
    // không được kéo theo tải lại toàn bộ dữ liệu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, refreshAll])

  // Lưu bản sao dữ liệu lên máy sau mỗi thay đổi (gom lại bằng độ trễ ngắn).
  useEffect(() => {
    if (!userId || !loaded || !dataValidRef.current) return
    const timer = setTimeout(() => {
      offlineSet(snapshotKey(userId), {
        decks,
        chapters,
        words,
        reviewLog,
        reviewDays,
        savedAt: new Date().toISOString(),
      })
    }, SNAPSHOT_SAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [userId, loaded, decks, chapters, words, reviewLog, reviewDays])

  // Có mạng lại → gửi kết quả đang chờ; nếu đang hiện bản sao trên máy thì tải lại dữ liệu mới.
  useEffect(() => {
    if (!userId) return
    const syncNow = () => {
      if (offlineRef.current) refreshAll()
      else if (outboxRef.current.length > 0) flushOutbox()
    }
    window.addEventListener('online', syncNow)
    const timer = setInterval(() => {
      if (outboxRef.current.length > 0) flushOutbox().then((done) => done && offlineRef.current && refreshAll())
    }, SYNC_RETRY_MS)
    return () => {
      window.removeEventListener('online', syncNow)
      clearInterval(timer)
    }
    // offlineRef/outboxRef là ref ổn định từ useOutbox — có trong mảng chỉ để lint yên tâm.
  }, [userId, refreshAll, flushOutbox, offlineRef, outboxRef])

  // Báo 1 lần cho mỗi đợt mất mạng (không báo lại sau từng thẻ).
  const noteOfflineSave = useCallback(() => {
    if (!offlineRef.current) {
      toast(i18n.t('data:offlineSaved'), 'error')
    }
    markOffline(true)
  }, [toast, markOffline, offlineRef])

  // Câu giao tiếp (PhrasesContext) dùng CHUNG hàng đợi này: một hàng đợi, một lần gửi lại khi có
  // mạng, một con số "đang chờ đồng bộ" — thay vì mỗi loại dữ liệu tự lo phần đồng bộ của mình.
  const queuePhraseGrade = useCallback(
    (phraseId, fields) => {
      queuePhraseProgress(phraseId, fields)
      noteOfflineSave()
    },
    [queuePhraseProgress, noteOfflineSave],
  )
  const withPendingPhraseProgress = useCallback(
    (phrases) => applyPendingPhraseProgress(phrases, outboxRef.current),
    [outboxRef],
  )
  // Collocation (CollocationsContext) cũng đi chung hàng đợi này.
  const queueCollocationGrade = useCallback(
    (collocationId, fields) => {
      queueCollocationProgress(collocationId, fields)
      noteOfflineSave()
    },
    [queueCollocationProgress, noteOfflineSave],
  )
  const withPendingCollocationProgress = useCallback(
    (collocations) => applyPendingCollocationProgress(collocations, outboxRef.current),
    [outboxRef],
  )

  const deckName = useCallback(
    (deckId) => {
      const d = decks.find((x) => x.id === deckId)
      return d ? d.name : i18n.t('decks:uncategorized')
    },
    [decks],
  )
  const deckColor = useCallback(
    (deckId) => {
      const d = decks.find((x) => x.id === deckId)
      return d ? d.color : '#5a6584'
    },
    [decks],
  )

  const createDeck = useCallback(
    async (name, { chapterId = null } = {}) => {
      const color = DECK_COLORS[decks.length % DECK_COLORS.length]
      const payload = { name, color, user_id: user.id }
      if (chapterId) payload.chapter_id = chapterId
      const { data, error } = await decksApi.insertDeck(payload)
      if (error) {
        toast(i18n.t('data:deck.createFailed', { message: apiErrorMessage(error) }), 'error')
        return null
      }
      setDecks((prev) => [...prev, data])
      toast(i18n.t('data:deck.created', { name }), 'success')
      return data
    },
    [decks, user, toast],
  )

  // Tạo chủ đề DÙNG CHUNG cho 1 nhóm (giai đoạn 3) — BE chỉ cho trưởng nhóm/super admin của
  // group_id đó tạo thành công; người không đủ quyền nhận lỗi từ server (không tự chặn ở client,
  // đúng nguyên tắc "server là tầng thực thi quyền duy nhất" của app này).
  const createGroupDeck = useCallback(
    async (name, groupId, { chapterId = null } = {}) => {
      const color = DECK_COLORS[decks.length % DECK_COLORS.length]
      const payload = { name, color, user_id: user.id, group_id: groupId }
      if (chapterId) payload.chapter_id = chapterId
      const { data, error } = await decksApi.insertDeck(payload)
      if (error) {
        toast(i18n.t('data:deck.groupCreateFailed', { message: apiErrorMessage(error) }), 'error')
        return null
      }
      setDecks((prev) => [...prev, data])
      toast(i18n.t('data:deck.groupCreated', { name }), 'success')
      return data
    },
    [decks, user, toast],
  )

  // Chủ đề do máy chủ tạo/đổi tên giùm (VD tạo bộ bài đọc → tự tạo chủ đề cùng tên): đưa vào state cục bộ
  // để các ô chọn chủ đề thấy ngay, không phải tải lại toàn bộ.
  const upsertDeckLocal = useCallback((deck) => {
    setDecks((prev) =>
      prev.some((d) => d.id === deck.id)
        ? prev.map((d) => (d.id === deck.id ? { ...d, ...deck } : d))
        : [...prev, deck],
    )
  }, [])

  const renameDeck = useCallback(
    async (id, name) => {
      const { error } = await decksApi.updateDeckName(id, name)
      if (error) {
        toast(i18n.t('data:deck.renameFailed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      setDecks((prev) => prev.map((d) => (d.id === id ? { ...d, name } : d)))
    },
    [toast],
  )

  // Đưa chủ đề vào chương (chapterId = null → bỏ ra khỏi chương). Máy chủ chặn ghép chủ đề với
  // chương khác phạm vi (cá nhân ↔ nhóm), lỗi đó hiện thành thông báo.
  const setDeckChapter = useCallback(
    async (deckId, chapterId) => {
      const { error } = await decksApi.updateDeckChapter(deckId, chapterId)
      if (error) {
        toast(i18n.t('data:chapter.moveFailed', { message: apiErrorMessage(error) }), 'error')
        return false
      }
      setDecks((prev) => prev.map((d) => (d.id === deckId ? { ...d, chapter_id: chapterId } : d)))
      return true
    },
    [toast],
  )

  // groupId có → chương dùng chung của nhóm (chỉ trưởng nhóm tạo được, máy chủ kiểm tra).
  const createChapter = useCallback(
    async (name, groupId = null) => {
      const payload = { name }
      if (groupId) payload.group_id = groupId
      const { data, error } = await chaptersApi.insertChapter(payload)
      if (error) {
        toast(i18n.t('data:chapter.createFailed', { message: apiErrorMessage(error) }), 'error')
        return null
      }
      setChapters((prev) => [...prev, data])
      toast(i18n.t('data:chapter.created', { name }), 'success')
      return data
    },
    [toast],
  )

  const renameChapter = useCallback(
    async (id, name) => {
      const { error } = await chaptersApi.updateChapterName(id, name)
      if (error) {
        toast(i18n.t('data:chapter.renameFailed', { message: apiErrorMessage(error) }), 'error')
        return false
      }
      setChapters((prev) => prev.map((c) => (c.id === id ? { ...c, name } : c)))
      return true
    },
    [toast],
  )

  // Xoá chương KHÔNG xoá chủ đề hay từ nào: các chủ đề trong đó trở về "Chưa xếp chương"
  // (máy chủ ON DELETE SET NULL). Vì không mất dữ liệu nên xoá ngay, không cần hoàn tác.
  const deleteChapter = useCallback(
    async (chapter) => {
      const { error } = await chaptersApi.deleteChapter(chapter.id)
      if (error) {
        toast(i18n.t('data:chapter.deleteFailed', { message: apiErrorMessage(error) }), 'error')
        return false
      }
      setChapters((prev) => prev.filter((c) => c.id !== chapter.id))
      setDecks((prev) => prev.map((d) => (d.chapter_id === chapter.id ? { ...d, chapter_id: null } : d)))
      toast(i18n.t('data:chapter.deleted', { name: chapter.name }), 'success')
      return true
    },
    [toast],
  )

  // Xoá thật sự trên server — chỉ được gọi sau khi hết thời gian hoàn tác (hoặc khi cần "chốt" ngay).
  const commitDelete = useCallback(
    async (pending) => {
      if (!pending) return
      if (pending.type === 'word') {
        const { error } = await wordsApi.deleteWord(pending.item.id)
        if (error) {
          toast(i18n.t('data:deleteFailed', { message: apiErrorMessage(error) }), 'error')
          // Khôi phục lại trong UI vì thật ra chưa xoá được ở server — tránh mất từ khỏi danh sách
          // trong khi nó vẫn còn tồn tại trên server (dữ liệu "ma" người dùng không thấy nhưng chưa mất).
          setWords((prev) => (prev.some((w) => w.id === pending.item.id) ? prev : [pending.item, ...prev]))
        }
      } else if (pending.type === 'deck') {
        const { error } = await decksApi.deleteDeck(pending.item.id)
        if (error) {
          toast(i18n.t('data:deleteFailed', { message: apiErrorMessage(error) }), 'error')
          // Khôi phục lại trong UI vì thật ra chưa xoá được ở server
          setDecks((prev) => (prev.some((d) => d.id === pending.item.id) ? prev : [...prev, pending.item]))
        }
        // DB tự set deck_id = null cho các từ thuộc chủ đề này (ON DELETE SET NULL) — đồng bộ lại state cục bộ.
        else setWords((prev) => prev.map((w) => (w.deck_id === pending.item.id ? { ...w, deck_id: null } : w)))
      }
    },
    [toast],
  )

  // Xoá "mềm": ẩn khỏi UI ngay lập tức, nhưng chỉ thật sự xoá trên server sau UNDO_WINDOW_MS,
  // để người dùng còn kịp bấm "Hoàn tác". Mỗi mục có timer riêng và độc lập — xoá thêm 1 mục
  // mới không rút ngắn thời gian hoàn tác của mục xoá trước đó, kể cả khi UndoBar chỉ hiện
  // được mục gần nhất.
  const scheduleDelete = useCallback(
    (type, item) => {
      const entry = { type, item, timeoutId: null }
      entry.timeoutId = setTimeout(() => {
        commitDelete(entry)
        pendingQueueRef.current = pendingQueueRef.current.filter((e) => e !== entry)
        // Chỉ tắt UndoBar nếu nó đang hiển thị đúng mục vừa được chốt xoá — nếu người dùng đã
        // xoá thêm mục khác sau đó, UndoBar giờ đang hiện mục mới hơn nên không được đụng vào.
        setPendingDelete((prev) => (prev && prev.item === item ? null : prev))
      }, UNDO_WINDOW_MS)
      pendingQueueRef.current.push(entry)
      setPendingDelete({ type, item, expiresAt: Date.now() + UNDO_WINDOW_MS })
    },
    [commitDelete],
  )

  // Hoàn tác chỉ áp dụng cho mục đang hiển thị trên UndoBar (mục gần nhất).
  const undoDelete = useCallback(() => {
    if (!pendingDelete) return
    const entry = pendingQueueRef.current.find((e) => e.item === pendingDelete.item)
    if (entry) {
      clearTimeout(entry.timeoutId)
      pendingQueueRef.current = pendingQueueRef.current.filter((e) => e !== entry)
    }
    const { type, item } = pendingDelete
    setPendingDelete(null)
    if (type === 'word') setWords((prev) => [item, ...prev])
    else if (type === 'deck') setDecks((prev) => [...prev, item])
  }, [pendingDelete])

  const deleteDeck = useCallback(
    (deck) => {
      setDecks((prev) => prev.filter((d) => d.id !== deck.id))
      scheduleDelete('deck', deck)
    },
    [scheduleDelete],
  )

  const addWord = useCallback(
    async (payload) => {
      const { data, error } = await wordsApi.insertWord(payload)
      if (error) {
        toast(i18n.t('data:word.saveFailed', { message: apiErrorMessage(error) }), 'error')
        return null
      }
      // Trigger `handle_new_word` ở server đã tự tạo dòng word_progress mặc định — ghép object
      // mặc định tương ứng vào state cục bộ ngay để UI có due_at/... dùng được luôn, không cần
      // load lại từ server.
      const merged = { ...defaultProgress(), ...data }
      setWords((prev) => [merged, ...prev])
      toast(i18n.t('data:word.saved', { word: payload.word }), 'success')
      return merged
    },
    [toast],
  )

  // Tách payload theo bảng đích: các trường tiến trình học (PROGRESS_FIELDS) ghi vào
  // `word_progress`, mọi trường còn lại (nội dung từ + tags) ghi vào `words` — 1 lệnh
  // updateWord() có thể đụng tới cả 2 bảng (hiếm khi xảy ra trong app hiện tại, nhưng hàm này
  // hỗ trợ payload trộn lẫn để an toàn về sau).
  const updateWord = useCallback(
    async (id, payload) => {
      const contentPayload = {}
      const progressPayload = {}
      for (const key of Object.keys(payload)) {
        if (PROGRESS_FIELD_SET.has(key)) progressPayload[key] = payload[key]
        else contentPayload[key] = payload[key]
      }

      if (Object.keys(contentPayload).length > 0) {
        const { error } = await wordsApi.updateWordContent(id, contentPayload)
        if (!error) setWords((prev) => prev.map((w) => (w.id === id ? { ...w, ...contentPayload } : w)))
        if (error) {
          toast(i18n.t('data:word.updateFailed', { message: apiErrorMessage(error) }), 'error')
          return { ok: false }
        }
      }

      if (Object.keys(progressPayload).length > 0) {
        // upsert (thay vì update) để vẫn hoạt động đúng cho trường hợp hiếm gặp dòng word_progress
        // chưa tồn tại (VD: dữ liệu cũ trước khi có trigger handle_new_word) — trigger + backfill
        // migration đảm bảo điều này gần như không bao giờ xảy ra, upsert chỉ là lưới an toàn.
        const { error } = await progressApi.upsertProgress({ word_id: id, user_id: user.id, ...progressPayload })
        if (isNetworkError(error)) {
          // Mất mạng: giữ kết quả trong hàng đợi trên máy, gửi lại sau — việc học không bị chặn.
          queueProgress(id, progressPayload)
          noteOfflineSave()
        } else if (error) {
          toast(i18n.t('data:word.progressFailed', { message: apiErrorMessage(error) }), 'error')
          return { ok: false }
        }
        setWords((prev) => prev.map((w) => (w.id === id ? { ...w, ...progressPayload } : w)))
      }

      return { ok: true }
    },
    [user, toast, queueProgress, noteOfflineSave],
  )

  const deleteWord = useCallback(
    (word) => {
      setWords((prev) => prev.filter((w) => w.id !== word.id))
      scheduleDelete('word', word)
    },
    [scheduleDelete],
  )

  // Nếu người dùng rời app (đăng xuất, đóng tab) trong lúc còn 1 mục đang chờ hoàn tác,
  // chốt xoá luôn thay vì để mất dấu — tránh vừa không xoá vừa không hiện lại trong UI.
  useEffect(() => {
    return () => {
      pendingQueueRef.current.forEach((entry) => {
        clearTimeout(entry.timeoutId)
        commitDelete(entry)
      })
      pendingQueueRef.current = []
    }
  }, [commitDelete])

  // Cập nhật nhanh 1 từ trong state cục bộ mà không gọi lại toàn bộ danh sách
  const patchWordLocal = useCallback((id, patch) => {
    setWords((prev) => prev.map((w) => (w.id === id ? { ...w, ...patch } : w)))
  }, [])

  // Ghi 1 dòng nhật ký ôn tập — dùng cho mục tiêu ngày, chuỗi ngày học, biểu đồ hoạt động.
  // direction: 'recognition' (Anh→Việt, mặc định) | 'production' (Việt→Anh).
  // source: 'study' (tab Học) | 'quiz' | 'spelling' — Quiz/Chính tả cũng được tính vào mục tiêu
  // và chuỗi ngày, nhưng KHÔNG trừ vào giới hạn thẻ ôn/từ mới của tab Học (xem studyQueue.js).
  // signals: { answerMs, wrongAnswer } — dữ liệu cho lịch ôn thông minh, chỉ gửi khi người học bật
  // tính năng này (lib/reviewSignals.js).
  const logReview = useCallback(
    async (wordId, quality, direction = 'recognition', source = 'study', signals = {}) => {
      const entry = {
        user_id: user.id,
        word_id: wordId,
        quality,
        direction,
        source,
        reviewed_at: new Date().toISOString(),
        ...reviewSignals(signals, personalizationEnabled),
      }
      setReviewLog((prev) => [{ ...entry, id: 'tmp-' + Date.now() }, ...prev])
      // Máy chủ cộng study_count khi nhận dòng nhật ký này; cộng sẵn ở đây để trạng thái học đổi liền.
      setWords((prev) => prev.map((w) => (w.id === wordId ? { ...w, study_count: (w.study_count || 0) + 1 } : w)))
      // Cộng ngay vào ngày hôm nay để chuỗi ngày học và biểu đồ hoạt động đổi liền, không phải
      // chờ lần tải lại dữ liệu kế tiếp.
      setReviewDays((prev) => {
        const today = dateKey(Date.now())
        const found = prev.find((d) => d.day === today)
        return found
          ? prev.map((d) => (d.day === today ? { ...d, count: d.count + 1 } : d))
          : [...prev, { day: today, count: 1 }]
      })
      const { error } = await reviewLogApi.insertReviewLogEntry(entry)
      // Mất mạng → xếp hàng gửi sau (kèm giờ ôn thật để giữ đúng chuỗi ngày học).
      if (isNetworkError(error)) queueReview(entry)
      // Lỗi khác không chặn việc học — chỉ ảnh hưởng thống kê.
      else if (error) console.warn('Không ghi được nhật ký ôn tập:', error.message)
    },
    [user, queueReview, personalizationEnabled],
  )

  // Nhập hàng loạt từ file backup (JSON/CSV). Tự tạo chủ đề còn thiếu theo tên,
  // bỏ qua các từ đã tồn tại (so khớp không phân biệt hoa/thường).
  // rows: [{ word, meaning, meaning_en, example, ipa, audio_url, deck, tags, pos }]
  const importWords = useCallback(
    async (rows) => {
      // Làm sạch từng dòng theo đúng giới hạn của BE. Dòng thiếu từ/nghĩa hoặc vượt giới hạn độ
      // dài bị BỎ RIÊNG (tính vào "bỏ qua"), không làm hỏng cả file như khi gửi nguyên lô.
      const cleaned = rows.map((r) => ({
        word: (r.word || '').trim(),
        meaning: (r.meaning || '').trim(),
        meaning_en: (r.meaning_en || '').trim(),
        example: (r.example || '').trim(),
        ipa: (r.ipa || '').trim(),
        audio_url: sanitizeAudioUrl(r.audio_url),
        deck: (r.deck || '').trim().slice(0, LIMITS.deckName),
        tags: sanitizeTags(r.tags),
        pos: sanitizePos(r.pos),
      }))
      const valid = cleaned.filter((r) => r.word && r.meaning && wordRowFitsLimits(r))
      if (valid.length === 0) return { imported: 0, skipped: rows.length, decksCreated: 0 }

      // Chủ đề cộng đồng đã lưu chỉ đọc → không nhập từ vào đó (trùng tên thì tạo chủ đề riêng).
      const deckNameMap = new Map(decks.filter((d) => !d.followed).map((d) => [d.name.trim().toLowerCase(), d.id]))
      const neededDeckNames = [...new Set(valid.map((r) => r.deck).filter(Boolean))]
      const missingDeckNames = neededDeckNames.filter((n) => !deckNameMap.has(n.toLowerCase()))

      const existingWordKeys = new Set(words.map((w) => w.word.trim().toLowerCase()))
      const seenInBatch = new Set()
      const newRows = []
      let skipped = rows.length - valid.length
      for (const r of valid) {
        const key = r.word.toLowerCase()
        if (existingWordKeys.has(key) || seenInBatch.has(key)) {
          skipped += 1
          continue
        }
        seenInBatch.add(key)
        newRows.push(r)
      }
      if (newRows.length === 0) return { imported: 0, skipped, decksCreated: 0 }

      // Chỉ tạo chủ đề còn thiếu cho những dòng THẬT SỰ sẽ được nhập (tránh chủ đề rỗng).
      const deckNamesToCreate = missingDeckNames.filter((n) =>
        newRows.some((r) => r.deck.toLowerCase() === n.toLowerCase()),
      )
      const newDecks = []
      for (const [ci, names] of chunk(deckNamesToCreate, BULK_DECKS_CHUNK).entries()) {
        const payload = names.map((name, i) => ({
          name,
          color: DECK_COLORS[(decks.length + ci * BULK_DECKS_CHUNK + i) % DECK_COLORS.length],
        }))
        const { data, error } = await decksApi.insertDecks(payload)
        if (error) {
          toast(i18n.t('data:import.deckCreateFailed', { message: apiErrorMessage(error) }), 'error')
          break
        }
        newDecks.push(...(data || []))
      }
      newDecks.forEach((d) => deckNameMap.set(d.name.trim().toLowerCase(), d.id))
      if (newDecks.length > 0) setDecks((prev) => [...prev, ...newDecks])

      const toInsert = newRows.map((r) => ({
        word: r.word,
        meaning: r.meaning,
        meaning_en: r.meaning_en,
        example: r.example,
        ipa: r.ipa,
        audio_url: r.audio_url,
        deck_id: r.deck ? deckNameMap.get(r.deck.toLowerCase()) || null : null,
        tags: r.tags,
        pos: r.pos,
      }))

      // Gửi theo lô (BE nhận tối đa 1000 từ/lần). Lô lỗi → dừng, giữ nguyên các lô đã nhập.
      let imported = 0
      for (const part of chunk(toInsert, BULK_WORDS_CHUNK)) {
        const { data, error } = await wordsApi.insertWords(part)
        if (error) {
          toast(i18n.t('data:import.wordsFailed', { message: apiErrorMessage(error) }), 'error')
          skipped += toInsert.length - imported
          break
        }
        imported += data.length
        setWords((prev) => [...data.map((d) => ({ ...defaultProgress(), ...d })), ...prev])
      }

      // deckIdByName: để phần nhập collocation (cùng file) gắn đúng chủ đề, kể cả chủ đề vừa tạo.
      return { imported, skipped, decksCreated: newDecks.length, deckIdByName: deckNameMap }
    },
    [decks, words, toast],
  )

  // Thêm nhiều từ cùng lúc vào 1 chủ đề đã chọn (dùng cho "Thêm hàng loạt").
  // Khác với importWords: không tạo chủ đề mới, deckId được chỉ định sẵn.
  const bulkAddWords = useCallback(
    async (rows, deckId) => {
      const existingKeys = new Set(words.map((w) => w.word.trim().toLowerCase()))
      const seenInBatch = new Set()
      const toInsert = []
      let skipped = 0

      for (const r of rows) {
        const word = (r.word || '').trim()
        const meaning = (r.meaning || '').trim()
        const key = word.toLowerCase()
        // Dòng thiếu/vượt giới hạn độ dài bị bỏ riêng — không làm hỏng cả lô.
        const fits = word.length <= LIMITS.word && meaning.length <= LIMITS.meaning
        if (!word || !meaning || !fits || existingKeys.has(key) || seenInBatch.has(key)) {
          skipped += 1
          continue
        }
        seenInBatch.add(key)
        toInsert.push({ word, meaning, example: '', ipa: '', audio_url: '', deck_id: deckId || null })
      }

      let imported = 0
      for (const part of chunk(toInsert, BULK_WORDS_CHUNK)) {
        const { data, error } = await wordsApi.insertWords(part)
        if (error) {
          toast(i18n.t('data:bulkAddFailed', { message: apiErrorMessage(error) }), 'error')
          skipped += toInsert.length - imported
          break
        }
        imported += data.length
        setWords((prev) => [...data.map((d) => ({ ...defaultProgress(), ...d })), ...prev])
      }
      return { imported, skipped }
    },
    [words, toast],
  )

  const isEmpty = loaded && !loadError && decks.length === 0 && words.length === 0

  // useMemo cho value object của Provider — DataContext có RẤT nhiều consumer trên khắp app
  // (StudyPanel, QuizPanel, WordListPanel...), nên nếu không nhớ (memo) value, mỗi lần
  // DataProvider tự re-render vì 1 state không liên quan (VD pendingDelete đổi lúc xoá/hoàn
  // tác) sẽ tạo object value mới, kéo theo TẤT CẢ consumer re-render dù dữ liệu chúng thật sự
  // dùng (decks/words...) không hề đổi. Mọi hàm bên trong đã ổn định qua useCallback ở trên nên
  // useMemo ở đây có tác dụng thật, không chỉ để im lặng cảnh báo lint.
  const value = useMemo(
    () => ({
      decks,
      chapters,
      words,
      reviewLog,
      reviewDays,
      wordsLoading,
      loaded,
      loadError,
      isEmpty,
      deckName,
      deckColor,
      createDeck,
      createGroupDeck,
      renameDeck,
      upsertDeckLocal,
      deleteDeck,
      setDeckChapter,
      createChapter,
      renameChapter,
      deleteChapter,
      addWord,
      updateWord,
      deleteWord,
      bulkAddWords,
      patchWordLocal,
      logReview,
      importWords,
      pendingDelete,
      undoDelete,
      refreshAll,
      offline,
      pendingSyncCount,
      queuePhraseGrade,
      queueCollocationGrade,
      queueReview,
      withPendingPhraseProgress,
      withPendingCollocationProgress,
    }),
    [
      decks,
      chapters,
      words,
      reviewLog,
      reviewDays,
      wordsLoading,
      loaded,
      loadError,
      isEmpty,
      deckName,
      deckColor,
      createDeck,
      createGroupDeck,
      renameDeck,
      upsertDeckLocal,
      deleteDeck,
      setDeckChapter,
      createChapter,
      renameChapter,
      deleteChapter,
      addWord,
      updateWord,
      deleteWord,
      bulkAddWords,
      patchWordLocal,
      logReview,
      importWords,
      pendingDelete,
      undoDelete,
      refreshAll,
      offline,
      pendingSyncCount,
      queuePhraseGrade,
      queueCollocationGrade,
      queueReview,
      withPendingPhraseProgress,
      withPendingCollocationProgress,
    ],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

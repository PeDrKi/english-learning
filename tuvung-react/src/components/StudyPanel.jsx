import { Kbd } from '@/components/ui/kbd'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Progress } from '@/components/ui/progress'
import { useData } from '../contexts/useData'
import { useGroups } from '../contexts/useGroups'
import { useSettings } from '../contexts/useSettings'
import { useDeckById } from '../hooks/useDeckById'
import { useAllTags } from '../hooks/useAllTags'
import { computeNextInterval, formatInterval, getSrsState, srsFieldNames } from '../lib/srs'
import { GRADE_INFO } from '../lib/grades'
import { computeStreakInfo } from '../lib/stats'
import {
  MAX_REQUEUES,
  STUDY_DEFAULTS,
  buildStudyPlan,
  countReviewsToday,
  estimateMinutes,
  requeueForgotten,
} from '../lib/studyQueue'
import { hasTag, toggleTag, HARD_TAG } from '../lib/tags'
import { formatPos } from '../lib/partsOfSpeech'
import { isLeech, justBecameLeech, tagsWithHardFlag } from '../lib/leech'
import { canManageWord } from '../lib/permissions'
import { speakWord } from '../lib/dictionary'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import SettingsModal from './SettingsModal'
import StudySessionComplete from './StudySessionComplete'
import StudyTodayBar from './StudyTodayBar'
import { MOTION } from '../lib/motion'
import { cn } from '@/lib/utils'
import { ANSWER_KEYS, digitOf, useShortcut } from '../hooks/useShortcut'
import { useAnswerTimer } from '../hooks/useAnswerTimer'
import { takeStudyDeck } from '../lib/studyIntent'
import FocusColumn from './FocusColumn'
import DeckFilterOptions from './DeckFilterOptions'

// Ô chọn trong hàng bộ lọc: hết chiều ngang trên điện thoại, co theo nội dung trên màn rộng.
const FILTER_SELECT_WRAPPER = 'w-full sm:w-auto sm:min-w-[170px]'
// Hàng nút dưới thẻ (Xem đáp án / 4 mức chấm) — rộng bằng thẻ; khoảng cách trên nhỏ hơn ở điện thoại
// để thẻ + nút vừa màn hình thấp.
const GRADE_ROW = 'mt-3.5 flex w-full max-w-[440px] gap-2.5 min-[721px]:mt-6.5'

const DIRECTION_LABEL_KEY = { recognition: 'study:direction.recognition', production: 'study:direction.production' }

// Vuốt để chấm điểm (chỉ khi thẻ ĐÃ LẬT — trước khi lật, chạm/vuốt đều chỉ để lật thẻ, tránh
// nhầm lẫn với thao tác lật): kéo ngang theo ngón tay qua Pointer Events (gộp chung chuột +
// chạm + bút, không cần viết riêng touch/mouse). Vượt quá SWIPE_THRESHOLD_PX thì tính là 1 lần
// vuốt thật (bay ra rồi mới chấm điểm) — kéo trái = "Quên", kéo phải = "Tốt". 2 mức còn lại
// (Khó/Dễ) vẫn cần bấm nút bên dưới — không gán cho vuốt vì dễ nhầm hướng nếu có tới 4 lựa chọn.
const SWIPE_THRESHOLD_PX = 90
const SWIPE_FLY_PX = 560
const SWIPE_FLY_MS = 220
const SWIPE_AGAIN_Q = 0 // trùng GRADE_INFO[0].q — vuốt trái
const SWIPE_GOOD_Q = 2 // trùng GRADE_INFO[2].q — vuốt phải

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export default function StudyPanel({ onSelectTab, onEditWord }) {
  const { t } = useTranslation()
  const {
    decks,
    chapters,
    words,
    reviewLog,
    reviewDays,
    wordsLoading,
    deckName,
    patchWordLocal,
    updateWord,
    logReview,
  } = useData()
  const { roleByGroupId, isSystemAdmin } = useGroups()
  const { settings } = useSettings()
  const deckById = useDeckById(decks)
  // Mở từ nút "Học chủ đề này" (bộ bài đọc…) → lọc sẵn đúng chủ đề đó.
  const [deckFilter, setDeckFilter] = useState(() => takeStudyDeck() || 'all')
  const [tagFilter, setTagFilter] = useState('all')
  const [directionFilter, setDirectionFilter] = useState('all') // all | recognition | production
  // Hàng đợi của PHIÊN đang học (phiên ngắn, tối đa settings.sessionSize thẻ — xem lib/studyQueue.js).
  const [queue, setQueue] = useState([]) // [{ id: wordId, direction, requeues? }]
  const [sessionDone, setSessionDone] = useState(0) // số thẻ đã xong hẳn trong phiên (không tính thẻ "Quên" còn quay lại)
  const [sessionStarted, setSessionStarted] = useState(false) // phiên này có thẻ nào không (phân biệt "vừa học xong" với "không có gì để học")
  // Số liệu của kế hoạch hôm nay ngoài phiên đang học — xem buildStudyPlan().
  const [plan, setPlan] = useState({ remainingToday: 0, newToday: 0, newSkipped: 0, reviewDeferred: 0 })
  const [sessionSeq, setSessionSeq] = useState(0) // tăng 1 mỗi lần bấm "Học thêm" → xây phiên kế tiếp
  const [ignoreReviewCap, setIgnoreReviewCap] = useState(false) // người học chủ động ôn thêm ngoài giới hạn ngày
  const [filtersOpen, setFiltersOpen] = useState(false) // bộ lọc thu gọn mặc định: mở tab là thấy thẻ ngay
  const [flipped, setFlipped] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const study = { ...STUDY_DEFAULTS, ...settings }
  // Đếm số lượt đã chấm theo TỪNG mức (Quên/Khó/Tốt/Dễ) trong phiên đang học — reset mỗi khi
  // hàng đợi được XÂY LẠI (đổi bộ lọc, hoặc mới vào tab), KHÔNG reset sau mỗi lần chấm 1 thẻ —
  // dùng để hiện màn tóm tắt khi học hết hàng đợi (xem SessionComplete bên dưới).
  const [sessionGrades, setSessionGrades] = useState({ 0: 0, 1: 0, 2: 0, 3: 0 })
  // Trạng thái vuốt: "đang kéo" là state React (đổi transition + kích hoạt re-render đúng 2 lần
  // mỗi lượt vuốt — lúc bắt đầu và lúc buông tay), NHƯNG độ lệch tức thời của ngón tay (dragX)
  // KHÔNG đi qua state — nếu để React re-render lại toàn bộ StudyPanel (thanh lọc, progress bar,
  // các nút chấm điểm...) ở MỖI sự kiện pointermove (có thể bắn ra hàng chục lần/giây khi kéo)
  // sẽ tốn công vô ích. Thay vào đó, dragXRef giữ giá trị mới nhất, còn hình ảnh (transform của
  // thẻ + độ mờ 2 nhãn QUÊN/TỐT) được ghi THẲNG vào DOM qua ref trong handlePointerMove — không
  // qua setState nên không kích hoạt re-render nào cả trong lúc kéo. Khi buông tay, 1 lần setState
  // duy nhất (setDragging/setFlyDirection) sẽ khiến React "tiếp quản" lại và render đúng giá trị
  // cuối (0 nếu bật lại vị trí cũ, hoặc điểm bay ra nếu đã vượt ngưỡng) — nhờ CSS transition đang
  // bật lại đúng lúc này, trình duyệt tự nội suy mượt từ vị trí kéo tay cuối cùng sang đó.
  const dragXRef = useRef(0)
  const [dragging, setDragging] = useState(false)
  const [flyDirection, setFlyDirection] = useState(null) // null | 'again' | 'good' — đang bay ra sau khi vuốt qua ngưỡng
  const stageRef = useRef(null)
  const cardRef = useRef(null)
  const restoreCardFocusRef = useRef(false)
  // Nút "Xem đáp án" — nơi trả focus về sau mỗi lần chấm (xem useEffect theo cardKey).
  const revealBtnRef = useRef(null)
  const prevWordsLoadingRef = useRef(false)
  const justDraggedRef = useRef(false) // chặn sự kiện click (lật thẻ) bắn ra ngay sau 1 lần vuốt thật sự
  const badgeAgainRef = useRef(null)
  const badgeGoodRef = useRef(null)
  const allTags = useAllTags(words)

  // Xây phiên học mới khi: mới vào tab, đổi bộ lọc/cài đặt, hoặc bấm "Học thêm" (sessionSeq).
  // Toàn bộ luật chọn thẻ (phiên ngắn, giới hạn mỗi ngày, ưu tiên thẻ quá hạn lâu nhất, xen kẽ
  // từ mới) nằm ở buildStudyPlan() — hàm thuần, có test riêng.
  useEffect(() => {
    // Chưa tải xong danh sách từ thì chưa dựng phiên: với tài khoản nhiều từ, trang đầu chỉ là
    // 1000 từ MỚI NHẤT — dựng phiên từ đó sẽ bỏ sót đúng những từ đang đến hạn. Khi tải xong,
    // effect chạy lại và dựng phiên đầy đủ; nếu người học đã kịp chấm thẻ thì giữ nguyên phiên
    // đang dở thay vì xoá sạch tiến trình của họ.
    const justFinishedLoading = prevWordsLoadingRef.current && !wordsLoading
    prevWordsLoadingRef.current = wordsLoading
    if (wordsLoading) return
    // Chỉ bỏ qua lần dựng lại DO TẢI XONG khi người học đã chấm thẻ — đổi bộ lọc hay bấm
    // "Học thêm" thì vẫn phải dựng phiên mới như thường.
    if (justFinishedLoading && sessionDone > 0) return
    const { session, ...rest } = buildStudyPlan({
      words,
      reviewLog,
      deckFilter,
      decks,
      tagFilter,
      directionFilter,
      newCardsPerDay: study.newCardsPerDay,
      reviewsPerDay: study.reviewsPerDay,
      sessionSize: study.sessionSize,
      ignoreReviewCap,
    })
    setQueue(session)
    setPlan(rest)
    setSessionStarted(session.length > 0)
    setSessionDone(0)
    setFlipped(false)
    setSessionGrades({ 0: 0, 1: 0, 2: 0, 3: 0 })
    // Cố ý không phụ thuộc `words`/`reviewLog`: mỗi lần chấm điểm đều thay đổi 2 giá trị này,
    // và ta không muốn xây lại (làm mất tiến trình) phiên đang học chỉ vì vừa chấm 1 thẻ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    deckFilter,
    tagFilter,
    directionFilter,
    study.newCardsPerDay,
    study.reviewsPerDay,
    study.sessionSize,
    sessionSeq,
    ignoreReviewCap,
    wordsLoading,
  ])

  // Mục tiêu ngày + chuỗi ngày học — tính lại sau mỗi lần chấm thẻ (reviewLog đổi).
  const reviewsToday = useMemo(() => countReviewsToday(reviewLog), [reviewLog])
  const streakInfo = useMemo(() => computeStreakInfo(reviewDays), [reviewDays])
  const activeFilterCount = [deckFilter, tagFilter, directionFilter].filter((v) => v !== 'all').length

  const current = useMemo(() => {
    if (queue.length === 0) return null
    const item = queue[0]
    const word = words.find((w) => w.id === item.id) || null
    return word ? { word, direction: item.direction } : null
  }, [queue, words])
  const currentWord = current?.word || null
  const currentDirection = current?.direction || 'recognition'
  const isProduction = currentDirection === 'production'
  const currentSrsState = currentWord ? getSrsState(currentWord, currentDirection) : null
  // Danh tính của thẻ đang hiện: đổi sau MỖI lần chấm (kể cả khi cùng một từ quay lại vì "Quên").
  const cardKey = currentWord ? `${currentWord.id}:${currentDirection}:${sessionDone}:${queue[0]?.requeues || 0}` : null

  // Thẻ mới vừa được dựng (key đổi): dọn dấu vết của thao tác kéo trên thẻ cũ — thẻ cũ bị gỡ nên
  // không còn nhận pointerup/click để tự dọn — và trả focus về nút "Xem đáp án" của thẻ mới nếu
  // trước đó focus đang ở trong khu vực thẻ (người dùng bàn phím/trình đọc màn hình không bị văng
  // về đầu trang sau mỗi lần chấm). Trước đây trả focus về chính thẻ, nhưng thẻ không còn là điều
  // khiển focus được nữa — xem chú thích role="group" ở dưới.
  useEffect(() => {
    justDraggedRef.current = false
    dragXRef.current = 0
    if (restoreCardFocusRef.current) {
      restoreCardFocusRef.current = false
      revealBtnRef.current?.focus({ preventScroll: true })
    }
  }, [cardKey])
  // Thời gian từ lúc thẻ hiện ra tới lúc chấm — dữ liệu cho lịch ôn thông minh.
  const answerElapsed = useAnswerTimer(cardKey)

  // Phím tắt (bản máy tính): Space/Enter lật thẻ; 1–4 chấm điểm khi đã lật; mũi tên trái/phải là
  // Quên/Tốt (khớp hướng vuốt trên điện thoại); H đánh dấu "khó nhớ"; R nghe phát âm.
  const hasCard = !!currentWord
  const canFlagCurrent = currentWord ? canManageWord(currentWord, deckById, { roleByGroupId, isSystemAdmin }) : false
  useShortcut(['space', 'enter'], () => setFlipped((f) => !f), { enabled: hasCard, activation: true })
  useShortcut(ANSWER_KEYS, (e) => handleGrade(digitOf(e) - 1, { fromKeyboard: true }), {
    enabled: hasCard && flipped,
  })
  useShortcut('left', () => handleGrade(SWIPE_AGAIN_Q, { fromKeyboard: true }), { enabled: hasCard && flipped })
  useShortcut('right', () => handleGrade(SWIPE_GOOD_Q, { fromKeyboard: true }), { enabled: hasCard && flipped })
  useShortcut('h', (e) => handleToggleHard(e, currentWord), { enabled: hasCard && canFlagCurrent })
  useShortcut('r', () => speakWord(currentWord.word, currentWord.audio_url), { enabled: hasCard })

  async function handleGrade(quality, { fromKeyboard = false } = {}) {
    if (!currentWord) return
    // Khối thẻ sắp được dựng lại (key mới): có cần trả focus về nút của thẻ mới không?
    //
    // Chấm bằng PHÍM thì chắc chắn có — và không thể dựa vào document.activeElement để biết: lúc
    // lật thẻ, nút "Xem đáp án" bị gỡ khỏi DOM nên focus đã rơi về <body> từ trước đó. Chấm bằng
    // chuột thì chỉ trả focus khi con trỏ bàn phím đang thật sự ở trong khu vực thẻ.
    const ae = document.activeElement
    restoreCardFocusRef.current =
      fromKeyboard ||
      !!(stageRef.current?.contains(ae) || ae?.closest?.('[data-study-actions]') || ae === revealBtnRef.current)
    setDragging(false) // chấm bằng phím khi đang kéo dở: thẻ cũ bị gỡ, không còn pointerup để tự tắt
    const f = srsFieldNames(currentDirection)
    const now = Date.now()
    const result = computeNextInterval(currentSrsState, quality, now)
    const dueAt = new Date(now + result.dueMs).toISOString()
    const updates = {
      [f.stability]: result.stability,
      [f.difficulty]: result.difficulty,
      [f.interval_days]: result.interval_days,
      [f.repetitions]: result.repetitions,
      [f.due_at]: dueAt,
      [f.last_reviewed_at]: new Date(now).toISOString(),
    }
    // Đếm số lần quên của từ (chung cho cả 2 chiều học — vấn đề nằm ở tấm thẻ, không ở chiều hỏi).
    // Chạm ngưỡng thì tự gắn nhãn "khó nhớ" một lần, để lọc ra được ở màn Từ vựng.
    if (quality === SWIPE_AGAIN_Q) {
      const lapses = (currentWord.lapses || 0) + 1
      updates.lapses = lapses
      if (justBecameLeech(lapses) && canFlagCurrent) updates.tags = tagsWithHardFlag(currentWord.tags)
    }
    patchWordLocal(currentWord.id, updates)
    updateWord(currentWord.id, updates)
    logReview(currentWord.id, quality, currentDirection, 'study', { answerMs: answerElapsed() })
    setSessionGrades((prev) => ({ ...prev, [quality]: (prev[quality] || 0) + 1 }))
    // "Quên" → thẻ quay lại sau vài thẻ khác trong CÙNG phiên (tối đa MAX_REQUEUES lần), để nhớ
    // lại ngay lúc còn "nóng" và kết thúc phiên với cảm giác đã thuộc. Các mức khác → xong thẻ.
    const comesBack = quality === SWIPE_AGAIN_Q && (queue[0]?.requeues || 0) < MAX_REQUEUES
    if (comesBack) setQueue((prev) => requeueForgotten(prev))
    else {
      setQueue((prev) => prev.slice(1))
      setSessionDone((n) => n + 1)
    }
    setFlipped(false)
    dragXRef.current = 0
    setFlyDirection(null)
  }

  // ---- Vuốt để chấm điểm (chỉ hoạt động khi thẻ đã lật) ----
  function handlePointerDown(e) {
    if (!flipped || flyDirection) return
    // setPointerCapture giữ pointer "dính" vào đúng phần tử này dù ngón tay/chuột di chuyển ra
    // ngoài biên thẻ khi đang kéo — bọc try/catch vì vài môi trường test (jsdom) hoặc trình
    // duyệt rất cũ có thể chưa hỗ trợ, không nên làm cả thao tác vuốt hỏng chỉ vì thiếu API này.
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* bỏ qua, vẫn kéo được bình thường */
    }
    e.currentTarget.dataset.startX = String(e.clientX)
    dragXRef.current = 0
    setDragging(true)
  }
  // Chỉ setState 1 lần cho MỖI lượt vuốt (ở handlePointerDown/Up) — trong lúc kéo, hàm này chạy
  // ở mỗi sự kiện pointermove nhưng KHÔNG gọi setState, mà ghi thẳng transform/opacity vào DOM
  // qua e.currentTarget (chính là thẻ) và 2 ref nhãn QUÊN/TỐT — xem giải thích đầy đủ ở khai báo
  // dragXRef bên trên.
  function handlePointerMove(e) {
    if (!dragging || flyDirection) return
    const startX = Number(e.currentTarget.dataset.startX || e.clientX)
    const dx = e.clientX - startX
    dragXRef.current = dx
    e.currentTarget.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg) ${flipped ? 'rotateY(180deg)' : ''}`
    if (badgeAgainRef.current)
      badgeAgainRef.current.style.opacity = dx < 0 ? String(Math.min(1, -dx / SWIPE_THRESHOLD_PX)) : '0'
    if (badgeGoodRef.current)
      badgeGoodRef.current.style.opacity = dx > 0 ? String(Math.min(1, dx / SWIPE_THRESHOLD_PX)) : '0'
  }
  function handlePointerUp() {
    if (!dragging) return
    const dx = dragXRef.current
    setDragging(false)
    if (Math.abs(dx) > 6) justDraggedRef.current = true // đủ để coi là 1 lần "kéo" thật, không phải tap đứng yên
    // Buông tay xong luôn tắt hẳn 2 nhãn QUÊN/TỐT ngay lập tức (dù bay ra hay bật lại vị trí cũ) —
    // không chờ tới lần re-render kế tiếp, tránh 1 khung hình nhãn còn hiện mờ mờ dù tay đã rời thẻ.
    if (badgeAgainRef.current) badgeAgainRef.current.style.opacity = '0'
    if (badgeGoodRef.current) badgeGoodRef.current.style.opacity = '0'
    if (dx > SWIPE_THRESHOLD_PX) {
      setFlyDirection('good')
      if (prefersReducedMotion()) handleGrade(SWIPE_GOOD_Q)
      else setTimeout(() => handleGrade(SWIPE_GOOD_Q), SWIPE_FLY_MS)
    } else if (dx < -SWIPE_THRESHOLD_PX) {
      setFlyDirection('again')
      if (prefersReducedMotion()) handleGrade(SWIPE_AGAIN_Q)
      else setTimeout(() => handleGrade(SWIPE_AGAIN_Q), SWIPE_FLY_MS)
    } else {
      dragXRef.current = 0 // chưa đủ ngưỡng — setDragging(false) ở trên sẽ kích hoạt re-render
      // với transform mặc định (0), và vì transition đã bật lại nên trình duyệt tự nội suy mượt
      // từ vị trí kéo tay cuối cùng (còn đọng lại trên DOM) về đúng vị trí cũ.
    }
  }

  // Đánh dấu nhanh 1 từ là "khó nhớ" ngay trong lúc học, không cần rời màn hình Học để mở
  // form sửa. Dùng chung nhãn phụ có sẵn (tags) nên vẫn lọc/tìm được ở mọi tab khác như bình
  // thường. stopPropagation để bấm nút này không vô tình lật thẻ.
  function handleToggleHard(e, word) {
    e.stopPropagation()
    const nextTags = toggleTag(word.tags, HARD_TAG)
    patchWordLocal(word.id, { tags: nextTags })
    updateWord(word.id, { tags: nextTags })
  }

  const isCurrentHard = currentWord ? hasTag(currentWord.tags, HARD_TAG) : false
  const flagBtn = currentWord && canFlagCurrent && (
    <button
      type="button"
      className="fc-flag"
      onClick={(e) => handleToggleHard(e, currentWord)}
      aria-pressed={isCurrentHard}
      aria-label={
        isCurrentHard
          ? t('study:card.unflagAria', { word: currentWord.word })
          : t('study:card.flagAria', { word: currentWord.word })
      }
      title={isCurrentHard ? t('study:card.unflag') : t('study:card.flag')}
    >
      {isCurrentHard ? '🚩' : '🏳️'}
    </button>
  )

  // Đang tải dở: nói rõ đang tải tới đâu thay vì để màn hình trống hoặc báo "chưa có từ nào".
  if (wordsLoading) {
    return (
      <>
        <Header sub={t('study:header.subtitle')} />
        <EmptyState icon="⏳" title={t('study:loading.title')} sub={t('study:loading.sub', { count: words.length })} />
      </>
    )
  }

  if (words.length === 0) {
    return (
      <>
        <Header sub={t('study:header.subtitle')} />
        <EmptyState
          icon="📇"
          title={t('study:empty.noWordsTitle')}
          sub={t('study:empty.noWordsText')}
          actionLabel={t('study:empty.addWord')}
          onAction={() => onSelectTab?.('add')}
        />
      </>
    )
  }

  return (
    // Cùng một cột hẹp canh giữa như Quiz/Chính tả: tiêu đề, thanh mục tiêu và tấm thẻ thẳng hàng
    // nhau thay vì tiêu đề dạt sát trái còn thẻ nằm giữa màn hình.
    <FocusColumn>
      <Header
        sub={
          queue.length > 0
            ? t('study:header.sessionSubtitle', { count: queue.length, minutes: estimateMinutes(queue.length) })
            : t('study:header.subtitle')
        }
        actions={
          // Bộ lọc thu gọn mặc định để mở tab là thấy thẻ ngay — người học tranh thủ không phải
          // cuộn qua 3 ô chọn mỗi lần vào.
          <>
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={filtersOpen}
              aria-controls="study-filters"
              onClick={() => setFiltersOpen((o) => !o)}
            >
              {activeFilterCount > 0 ? t('filters:toggleActive', { count: activeFilterCount }) : t('filters:toggle')}
              {filtersOpen ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-base"
              onClick={() => setShowSettings(true)}
              aria-label={t('study:header.settings')}
              title={t('study:header.settings')}
            >
              ⚙️
            </Button>
          </>
        }
      />
      {/* Đang lật thẻ thì chỉ giữ MỘT thanh (tiến độ phiên) và MỘT dòng chữ ngay trên thẻ — mục tiêu
          ngày và chuỗi gộp vào dòng đó. Màn "Hoàn thành phiên" đã tự ghi mục tiêu + chuỗi, nên thanh
          mục tiêu riêng chỉ hiện khi không có gì để học. */}
      {!currentWord && !sessionStarted && (
        <StudyTodayBar reviewsToday={reviewsToday} dailyGoal={study.dailyGoal} streak={streakInfo.streak} />
      )}
      {filtersOpen && (
        <div id="study-filters">
          {/* Điện thoại: mỗi ô chọn rộng hết hàng (dễ bấm, không tràn ngang ở 360px); màn rộng thì xếp ngang. */}
          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            <NativeSelect
              wrapperClassName={FILTER_SELECT_WRAPPER}
              aria-label={t('filters:byTopic')}
              value={deckFilter}
              onChange={(e) => setDeckFilter(e.target.value)}
            >
              <NativeSelectOption value="all">{t('filters:allTopics')}</NativeSelectOption>
              <DeckFilterOptions decks={decks} chapters={chapters} />
            </NativeSelect>
            {allTags.length > 0 && (
              <NativeSelect
                wrapperClassName={FILTER_SELECT_WRAPPER}
                aria-label={t('filters:byTag')}
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
              >
                <NativeSelectOption value="all">{t('filters:allTags')}</NativeSelectOption>
                {allTags.map((tag) => (
                  <NativeSelectOption key={tag} value={tag}>
                    {tag}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
            <NativeSelect
              wrapperClassName={FILTER_SELECT_WRAPPER}
              value={directionFilter}
              onChange={(e) => setDirectionFilter(e.target.value)}
              aria-label={t('study:direction.label')}
            >
              <NativeSelectOption value="all">{t('study:direction.all')}</NativeSelectOption>
              <NativeSelectOption value="recognition">{t('study:direction.recognition')}</NativeSelectOption>
              <NativeSelectOption value="production">{t('study:direction.production')}</NativeSelectOption>
            </NativeSelect>
            <Badge
              variant="secondary"
              className="border-border px-3 py-1.5 text-muted-foreground"
              title={t('study:limits.newTodayHint')}
            >
              {t('study:limits.newToday', { introduced: plan.newToday, limit: study.newCardsPerDay })}
            </Badge>
          </div>
          {(plan.newSkipped > 0 || plan.reviewDeferred > 0) && (
            // role="note": thông tin tĩnh, không cần trình đọc màn hình đọc chen ngang như role="alert".
            <Alert variant="warning" role="note" className="mb-4">
              <AlertDescription className="block">
                {plan.reviewDeferred > 0 && plan.newSkipped > 0
                  ? t('study:limits.deferredBoth', { reviews: plan.reviewDeferred, news: plan.newSkipped })
                  : plan.reviewDeferred > 0
                    ? t('study:limits.deferredReviews', { reviews: plan.reviewDeferred })
                    : t('study:limits.deferredNew', { news: plan.newSkipped })}
              </AlertDescription>
            </Alert>
          )}
        </div>
      )}

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}

      {!currentWord ? (
        sessionStarted ? (
          // Vừa học xong 1 phiên ngay trong lượt ghé thăm này — màn tóm tắt có cảm giác "xong
          // việc", kèm lời mời học thêm 1 phiên ngắn nữa nếu hôm nay còn thẻ (không ép).
          <StudySessionComplete
            sessionGrades={sessionGrades}
            remainingToday={plan.remainingToday}
            nextSize={Math.min(study.sessionSize, plan.remainingToday)}
            onContinue={() => setSessionSeq((n) => n + 1)}
            reviewsToday={reviewsToday}
            dailyGoal={study.dailyGoal}
            streak={streakInfo.streak}
            onViewStats={() => onSelectTab?.('stats')}
          />
        ) : plan.reviewDeferred > 0 ? (
          // Đã ôn đủ giới hạn hôm nay nhưng vẫn còn thẻ đến hạn → nói rõ là ĐỦ RỒI (không phải
          // "còn nợ"), và để người học tự quyết nếu muốn ôn thêm.
          <EmptyState
            icon="🌙"
            title={t('study:empty.enoughTitle')}
            sub={t('study:empty.enoughText', { count: plan.reviewDeferred })}
            actionLabel={t('study:empty.studyAnyway')}
            onAction={() => setIgnoreReviewCap(true)}
          />
        ) : (
          <EmptyState icon="✅" title={t('study:empty.doneTitle')} sub={t('study:empty.doneText')} />
        )
      ) : (
        <div className="flex flex-col items-center pb-3 min-[721px]:pt-2.5 min-[721px]:pb-8">
          {/* `value` là % để vẽ thanh; các aria-* ghi đè bằng số thẻ thật của phiên (Radix mặc định đọc "NN%"). */}
          <Progress
            className="mb-2.5 h-1.5 max-w-[440px] bg-border"
            indicatorClassName="bg-linear-to-r from-primary to-success motion-reduce:transition-none"
            value={(sessionDone / (sessionDone + queue.length)) * 100}
            aria-label={t('study:session.progressLabel')}
            aria-valuenow={sessionDone}
            aria-valuemin={0}
            aria-valuemax={sessionDone + queue.length}
            aria-valuetext={t('study:session.progressValueText', {
              done: sessionDone,
              total: sessionDone + queue.length,
            })}
          />
          <div className="mb-5 text-center text-[13px] text-muted-foreground">
            {t('study:session.position', { current: sessionDone + 1, total: sessionDone + queue.length })}
            {queue[0]?.requeues > 0 && ` · ${t('study:session.requeued')}`}
            {' · '}
            <span
              className={cn(reviewsToday >= study.dailyGoal && 'font-semibold text-success-text')}
              title={t('study:today.goalLabel')}
            >
              {t(reviewsToday >= study.dailyGoal ? 'study:session.goalReached' : 'study:session.goal', {
                done: reviewsToday,
                goal: study.dailyGoal,
              })}
            </span>
            {streakInfo.streak > 0 && (
              <span title={t('study:today.streakHint')}>
                {' '}
                · {t('study:today.streak', { count: streakInfo.streak })}
              </span>
            )}
          </div>
          {/* key đổi theo từng thẻ → React dựng lại khối thẻ, hiệu ứng "thẻ mới trượt vào" chạy lại và
              thẻ mới luôn bắt đầu ở mặt trước, đứng giữa (không quay ngược từ mặt sau của thẻ cũ). */}
          <div className={cn('flashcard-stage', MOTION.cardIn)} key={cardKey} ref={stageRef}>
            {/* 2 nhãn "QUÊN"/"TỐT" hiện dần theo độ vuốt — chỉ mang tính GỢI Ý trực quan cho thao
                tác chuột/chạm, không phải cách duy nhất để biết trạng thái (aria-label trên thẻ
                đã mô tả đủ cho trình đọc màn hình), nên đặt aria-hidden. */}
            {/* Độ mờ 2 nhãn này được ghi trực tiếp qua ref trong handlePointerMove (không qua
                state) — giá trị opacity:0 trong style ở đây chỉ là mốc "mặc định lúc chưa kéo/vừa
                buông tay", xem chú thích ở khai báo dragXRef. */}
            <div
              ref={badgeAgainRef}
              className="fc-swipe-badge fc-swipe-again"
              aria-hidden="true"
              style={{ opacity: 0 }}
            >
              {t('study:card.swipeAgain')}
            </div>
            <div ref={badgeGoodRef} className="fc-swipe-badge fc-swipe-good" aria-hidden="true" style={{ opacity: 0 }}>
              {t('study:card.swipeGood')}
            </div>
            {/* Thẻ KHÔNG mang role="button".
                Trước đây nó là div[role=button][tabIndex=0], nhưng bên trong có nút loa và nút gắn
                cờ — tức một điều khiển lồng trong một điều khiển (axe: `nested-interactive`, mức
                nghiêm trọng): trình đọc màn hình gộp cả thẻ thành một nút và không vào được 2 nút
                bên trong. Hai nút đó phải nằm trong thẻ vì chúng lật cùng mặt thẻ (hiệu ứng 3D),
                nên cách sửa là bỏ vai trò nút ở lớp ngoài.
                Người dùng bàn phím/trình đọc màn hình không mất gì: nút "Xem đáp án" ngay dưới thẻ
                là nút thật, có nhãn rõ ràng, và phím Cách/Enter vẫn lật thẻ nhờ listener gắn ở
                document phía trên (áp dụng dù đang focus vào đâu, trừ ô nhập). Thẻ giữ
                role="group" + aria-label để trình đọc màn hình vẫn biết đang đọc mặt nào của thẻ —
                "group" không phải vai trò điều khiển nên không gây lồng nhau.
                Vuốt trái/phải khi đã lật (Pointer Events — gộp chuột/chạm/bút) để chấm nhanh
                Quên/Tốt — xem handlePointerDown/Move/Up. justDraggedRef chặn sự kiện click "lật
                lại thẻ" bắn ra ngay sau khi vừa buông tay từ 1 lần vuốt thật sự. */}
            {/* Thẻ không phải điều khiển (xem chú thích ngay trên): nó vẫn nhận click/vuốt cho
                chuột và cảm ứng, còn đường bàn phím đi qua nút "Xem đáp án" và phím tắt. */}
            {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
            <div
              ref={cardRef}
              data-hotkey-surface=""
              className={`flashcard ${flipped ? 'flipped' : ''} ${flyDirection ? `fly-${flyDirection}` : ''}`}
              onClick={() => {
                if (justDraggedRef.current) {
                  justDraggedRef.current = false
                  return
                }
                setFlipped((f) => !f)
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                // Trong lúc kéo (dragging), transform thật hiển thị trên màn hình được
                // handlePointerMove ghi thẳng vào DOM, KHÔNG qua nhánh render này (xem dragXRef).
                // Giá trị JSX ở đây chỉ áp dụng lúc KHÔNG kéo: 0 khi đứng yên, hoặc điểm bay ra khi
                // flyDirection đã có — vẫn cần đúng vì đây là giá trị React "chốt lại" ngay khi
                // buông tay (setDragging(false)/setFlyDirection kích hoạt re-render duy nhất đó).
                transform: `translateX(${flyDirection ? (flyDirection === 'good' ? SWIPE_FLY_PX : -SWIPE_FLY_PX) : 0}px) rotate(${(flyDirection ? (flyDirection === 'good' ? SWIPE_FLY_PX : -SWIPE_FLY_PX) : 0) / 18}deg) ${flipped ? 'rotateY(180deg)' : ''}`,
                transition: dragging
                  ? 'none'
                  : prefersReducedMotion()
                    ? 'none'
                    : 'transform .4s cubic-bezier(.2,.8,.2,1)',
              }}
              role="group"
              aria-label={
                flipped
                  ? t('study:card.ariaFlipped')
                  : isProduction
                    ? t('study:card.ariaProduction')
                    : t('study:card.ariaRecognition')
              }
            >
              {isProduction ? (
                <>
                  {/* Chiều Việt→Anh: mặt trước hiện nghĩa tiếng Việt, người học tự nhớ lại từ
                      tiếng Anh trước khi lật — đây là "sản sinh" chủ động, khác với chiều
                      Anh→Việt (chỉ cần nhận diện nghĩa khi đã thấy mặt chữ). */}
                  <div className="fc-face fc-front">
                    <div className="fc-notch" />
                    <div className="fc-face-inner">
                      <div className="fc-deck-tag">{deckName(currentWord.deck_id)}</div>
                      <div className="fc-direction-tag">{t(DIRECTION_LABEL_KEY[currentDirection])}</div>
                      {flagBtn}
                      <div className="fc-meaning fc-meaning-front">{currentWord.meaning}</div>
                      <div className="fc-hint">{t('study:card.hintProduction')}</div>
                    </div>
                  </div>
                  <div className="fc-face fc-back">
                    <div className="fc-notch" />
                    <div className="fc-face-inner">
                      <div className="fc-deck-tag">{deckName(currentWord.deck_id)}</div>
                      <div className="fc-direction-tag">{t(DIRECTION_LABEL_KEY[currentDirection])}</div>
                      {flagBtn}
                      {/* Câu hỏi (nghĩa) hiện ĐỦ ngay trên đáp án: trước đây nó nằm ở nhãn góc thẻ, bị
                          cắt còn một dòng ("BỰC BỘI VÌ KHÔN…") nên lúc tự chấm không đọc lại được. */}
                      <div className="fc-back-prompt">{currentWord.meaning}</div>
                      <div className="fc-word">{currentWord.word}</div>
                      {currentWord.ipa && <div className="fc-ipa">{currentWord.ipa}</div>}
                      {currentWord.pos?.length > 0 && <div className="fc-pos">{formatPos(currentWord.pos)}</div>}
                      <button
                        type="button"
                        className="fc-speak"
                        onClick={(e) => {
                          e.stopPropagation()
                          speakWord(currentWord.word, currentWord.audio_url)
                        }}
                        aria-label={t('study:card.speak', { word: currentWord.word })}
                      >
                        🔊
                      </button>
                      {currentWord.meaning_en && (
                        <div className="fc-meaning-en" lang="en">
                          {currentWord.meaning_en}
                        </div>
                      )}
                      {currentWord.example && <div className="fc-example">"{currentWord.example}"</div>}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="fc-face fc-front">
                    <div className="fc-notch" />
                    <div className="fc-face-inner">
                      <div className="fc-deck-tag">{deckName(currentWord.deck_id)}</div>
                      {directionFilter === 'all' && (
                        <div className="fc-direction-tag">{t(DIRECTION_LABEL_KEY[currentDirection])}</div>
                      )}
                      {flagBtn}
                      <div className="fc-word">{currentWord.word}</div>
                      {currentWord.ipa && <div className="fc-ipa">{currentWord.ipa}</div>}
                      {currentWord.pos?.length > 0 && <div className="fc-pos">{formatPos(currentWord.pos)}</div>}
                      <button
                        type="button"
                        className="fc-speak"
                        onClick={(e) => {
                          e.stopPropagation()
                          speakWord(currentWord.word, currentWord.audio_url)
                        }}
                        aria-label={t('study:card.speak', { word: currentWord.word })}
                      >
                        🔊
                      </button>
                      <div className="fc-hint">{t('study:card.hintRecognition')}</div>
                    </div>
                  </div>
                  <div className="fc-face fc-back">
                    <div className="fc-notch" />
                    <div className="fc-face-inner">
                      <div className="fc-deck-tag">{deckName(currentWord.deck_id)}</div>
                      {directionFilter === 'all' && (
                        <div className="fc-direction-tag">{t(DIRECTION_LABEL_KEY[currentDirection])}</div>
                      )}
                      {flagBtn}
                      <div className="fc-back-prompt">{currentWord.word}</div>
                      <div className="fc-meaning">{currentWord.meaning}</div>
                      {currentWord.meaning_en && (
                        <div className="fc-meaning-en" lang="en">
                          {currentWord.meaning_en}
                        </div>
                      )}
                      {currentWord.example && <div className="fc-example">"{currentWord.example}"</div>}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
          {/* Mỗi lúc chỉ 1 việc cần làm: CHƯA lật thẻ → 1 nút lớn "Xem đáp án" (tự nhớ lại trước
              đã); lật rồi mới hiện 4 mức chấm. Hiện sẵn 4 nút chấm khi chưa thấy đáp án dễ khiến
              người học chấm theo cảm giác "chắc là biết" mà bỏ qua bước nhớ lại. */}
          {flipped ? (
            <div className={cn(GRADE_ROW, MOTION.stagger)} data-study-actions="">
              {GRADE_INFO.map((g) => (
                <button key={g.q} type="button" className={`grade-btn ${g.cls}`} onClick={() => handleGrade(g.q)}>
                  <span className="lbl">{t(g.labelKey)}</span>
                  <span className="interval">{formatInterval(currentSrsState, g.q)}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className={GRADE_ROW}>
              {/* Cao hơn cỡ lg một chút trên điện thoại: đây là nút bấm nhiều nhất của cả app. */}
              <Button
                ref={revealBtnRef}
                size="lg"
                className="h-14 flex-1 min-[721px]:h-13"
                onClick={() => setFlipped(true)}
              >
                {t('study:card.reveal')}
              </Button>
            </div>
          )}
          {/* Phím tắt chỉ có ích khi có bàn phím — ẩn ở bố cục điện thoại. */}
          <div className="mt-4.5 hidden text-center text-xs text-muted-foreground min-[721px]:block">
            <Trans i18nKey="study:card.shortcuts" components={{ kbd: <Kbd /> }} />
          </div>
          {/* Chỉ gợi ý vuốt SAU khi đã lật thẻ (trước đó vuốt chưa có tác dụng gì) — và chỉ hiện
              trên thiết bị cảm ứng, vì trên máy tính đã có dòng phím tắt phía trên rồi. */}
          {flipped && (
            <div
              className="mt-2.5 hidden text-center text-xs text-muted-foreground [@media(hover:none)_and_(pointer:coarse)]:block"
              aria-hidden="true"
            >
              {t('study:card.swipeHint')}
            </div>
          )}
          {/* Từ mãi không thuộc: nói thẳng và mời sửa thẻ. Quên nhiều lần thường là lỗi của tấm thẻ
              (nghĩa dài quá, trừu tượng quá, không có ví dụ nào để bám) chứ không phải lỗi trí nhớ —
              xem src/lib/leech.js. Chỉ hiện SAU khi lật và nằm DƯỚI các nút chấm: đặt trên thẻ như
              trước thì khối này đẩy nút "Xem đáp án" xuống dưới thanh điều hướng ở điện thoại
              (Pixel 7: nút ở y 801–857, thanh dưới bắt đầu từ 774) — đúng ở những thẻ khó nhất. Lời
              khuyên "sửa thẻ" cũng chỉ có nghĩa khi đã thấy lại mặt sau của thẻ. */}
          {flipped && isLeech(currentWord) && (
            <div className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-3 text-left text-[13px] leading-relaxed">
              <div>{t('study:leech.text', { count: currentWord.lapses })}</div>
              {onEditWord && canFlagCurrent && (
                <Button variant="outline" size="sm" className="mt-2.5" onClick={() => onEditWord(currentWord)}>
                  {t('study:leech.edit')}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </FocusColumn>
  )
}

function Header({ sub, actions }) {
  const { t } = useTranslation()
  return (
    // Không cho xuống dòng: 2 nút Bộ lọc/Cài đặt luôn nằm cùng hàng với tiêu đề để thẻ không bị đẩy xuống.
    <PageHeader title={t('study:header.title')} description={sub} className="mb-3.5">
      {actions}
    </PageHeader>
  )
}

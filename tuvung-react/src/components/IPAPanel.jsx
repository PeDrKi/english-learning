import { useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { BookOpen, Check, Eye, PencilLine, Volume2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { useData } from '../contexts/useData'
import { useToast } from '../contexts/useToast'
import { useAllTags } from '../hooks/useAllTags'
import { resultMessage } from '../lib/resultMessage'
import { speakWord } from '../lib/dictionary'
import { buildIpaQuestions, wordsWithIpa } from '../lib/ipaQuiz'
import { IPA_CONSONANTS, IPA_VOWELS } from '../lib/ipaReference'
import DeckTagFilterFields from './DeckTagFilterFields'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import { MOTION } from '../lib/motion'
import { ANSWER_KEYS, digitOf, useShortcut } from '../hooks/useShortcut'
import OptionKey from './OptionKey'
import { deckIdsForFilter } from '../lib/chapters'

const COUNT_OPTIONS = [5, 10, 20]
const DIRECTION_OPTIONS = [
  { id: 'mixed', labelKey: 'ipa:quiz.directions.mixed' },
  { id: 'wordToIpa', labelKey: 'ipa:quiz.directions.wordToIpa' },
  { id: 'ipaToWord', labelKey: 'ipa:quiz.directions.ipaToWord' },
]
const PAGE_SIZE = 20
const VIEWS = [
  { id: 'reference', Icon: BookOpen, labelKey: 'ipa:views.reference' },
  { id: 'browse', Icon: Eye, labelKey: 'ipa:views.browse' },
  { id: 'quiz', Icon: PencilLine, labelKey: 'ipa:views.quiz' },
]

const GROUP_LABEL = 'text-sm leading-none font-medium'
// Khung tab vẫn nhận focus bàn phím (mặc định của Radix) nên phải có viền lấy nét nhìn thấy được.
const TAB_PANEL = 'rounded-md focus-visible:ring-[3px] focus-visible:ring-ring/50'

// Từ thiếu `ipa` bị bỏ qua lặng lẽ ở MỌI nơi trong tab này (bảng tra cứu tĩnh không cần ipa của
// người dùng nên không bị ảnh hưởng) — không có màn hình riêng nhắc điền IPA còn thiếu, vì phần
// lớn từ được tra cứu tự động lúc "Thêm từ" đã có sẵn; xem `lib/ipaQuiz.js#wordsWithIpa`.
export default function IPAPanel({ onSelectTab }) {
  const { t } = useTranslation()
  const { decks, chapters, words } = useData()
  const toast = useToast()
  const [view, setView] = useState('reference')
  const ipaWords = useMemo(() => wordsWithIpa(words), [words])

  return (
    <>
      <PageHeader title={t('ipa:header.title')} description={t('ipa:header.description')} />
      {/* activationMode="manual": mũi tên chỉ di chuyển focus giữa các tab, phải Enter/bấm mới đổi tab —
          để lỡ tay nhấn ←/→ khi đang làm bài luyện tập không làm mất bài. */}
      <Tabs value={view} onValueChange={setView} activationMode="manual">
        <TabsList aria-label={t('ipa:views.label')} className="w-full sm:w-fit">
          {VIEWS.map(({ id, Icon, labelKey }) => (
            <TabsTrigger key={id} value={id}>
              <Icon aria-hidden="true" />
              {t(labelKey)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="reference" className={TAB_PANEL}>
          <ReferenceView />
        </TabsContent>
        <TabsContent value="browse" className={TAB_PANEL}>
          <BrowseView ipaWords={ipaWords} decks={decks} chapters={chapters} onSelectTab={onSelectTab} />
        </TabsContent>
        <TabsContent value="quiz" className={TAB_PANEL}>
          <QuizView ipaWords={ipaWords} decks={decks} chapters={chapters} toast={toast} onSelectTab={onSelectTab} />
        </TabsContent>
      </Tabs>
    </>
  )
}

// ---------- Bảng tra cứu (tĩnh, không phụ thuộc bộ từ vựng) ----------
function ReferenceView() {
  const { t } = useTranslation()
  return (
    <div className={cn('grid gap-6', MOTION.enter)}>
      <p className="max-w-2xl text-[13px] leading-relaxed text-muted-foreground">{t('ipa:reference.intro')}</p>
      <IpaGroup title={t('ipa:reference.vowels')} items={IPA_VOWELS} />
      <IpaGroup title={t('ipa:reference.consonants')} items={IPA_CONSONANTS} />
    </div>
  )
}

// Lưới ký hiệu là thành phần đặc thù của app — giữ class + CSS riêng (ipa-grid/ipa-cell…).
function IpaGroup({ title, items }) {
  const { t } = useTranslation()
  return (
    <section>
      <h2 className="mb-2.5 font-serif text-lg font-semibold">{title}</h2>
      <div className="ipa-grid">
        {items.map((it) => (
          <button
            key={it.symbol}
            type="button"
            className="ipa-cell"
            onClick={() => speakWord(it.example, null, { lang: 'en-GB' })}
            aria-label={t('ipa:reference.speakSymbol', { symbol: it.symbol, example: it.example })}
            title={it.note}
          >
            <span className="ipa-symbol">/{it.symbol}/</span>
            <span className="ipa-example">{it.example}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

// ---------- Xem từ (chỉ từ đã có IPA, lọc theo chủ đề/nhãn, có phân trang) ----------
function BrowseView({ ipaWords, decks, chapters, onSelectTab }) {
  const { t } = useTranslation()
  const [deckFilter, setDeckFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState('all')
  const [page, setPage] = useState(1)
  const allTags = useAllTags(ipaWords)

  const filtered = useMemo(() => {
    let list = ipaWords.slice()
    const deckIds = deckIdsForFilter(deckFilter, decks)
    if (deckIds) list = list.filter((w) => deckIds.has(w.deck_id))
    if (tagFilter !== 'all')
      list = list.filter((w) => (w.tags || []).some((tag) => tag.toLowerCase() === tagFilter.toLowerCase()))
    return list
  }, [ipaWords, decks, deckFilter, tagFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  if (ipaWords.length === 0) {
    return (
      <EmptyState
        icon="👁️"
        title={t('ipa:browse.empty.title')}
        sub={t('ipa:browse.empty.sub')}
        actionLabel={t('ipa:addWord')}
        onAction={() => onSelectTab?.('add')}
      />
    )
  }

  return (
    <div className={MOTION.enter}>
      <div className="mb-4 flex max-w-md flex-col gap-4">
        <DeckTagFilterFields
          decks={decks}
          chapters={chapters}
          deckValue={deckFilter}
          onDeckChange={(v) => {
            setDeckFilter(v)
            setPage(1)
          }}
          allTags={allTags}
          tagValue={tagFilter}
          onTagChange={(v) => {
            setTagFilter(v)
            setPage(1)
          }}
        />
      </div>
      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('ipa:browse.noMatch')}</p>
      ) : (
        <>
          <div className="grid gap-2">
            {pageItems.map((w) => (
              <Card key={w.id} className="flex-row items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-serif text-base font-semibold break-words">{w.word}</span>
                    <span className="font-mono text-xs text-muted-foreground">{w.ipa}</span>
                  </div>
                  <div className="mt-0.5 text-[13px] break-words text-muted-foreground">{w.meaning}</div>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => speakWord(w.word, w.audio_url)}
                  aria-label={t('ipa:browse.speakWord', { word: w.word })}
                >
                  <Volume2 aria-hidden="true" />
                </Button>
              </Card>
            ))}
          </div>
          {pageCount > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
                aria-label={t('ipa:browse.previousLabel')}
              >
                {t('ipa:browse.previous')}
              </Button>
              <span className="px-1.5 text-xs whitespace-nowrap text-muted-foreground">
                {t('ipa:browse.pageInfo', { page: currentPage, pageCount, count: filtered.length })}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === pageCount}
                onClick={() => setPage(currentPage + 1)}
                aria-label={t('ipa:browse.nextLabel')}
              >
                {t('ipa:browse.next')}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ---------- Luyện tập (trắc nghiệm IPA — gộp cả "trắc nghiệm" lẫn "kiểm tra đánh giá" thành
// 1 luồng duy nhất: làm 1 loạt câu rồi xem điểm/% ở cuối, giống hệt mô hình Quiz đã có) ----------
function QuizView({ ipaWords, decks, chapters, toast, onSelectTab }) {
  const { t } = useTranslation()
  const [stage, setStage] = useState('setup') // setup | question | result
  const [deckFilter, setDeckFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState('all')
  const [count, setCount] = useState(10)
  const [direction, setDirection] = useState('mixed')
  const [questions, setQuestions] = useState([])
  const [index, setIndex] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [answered, setAnswered] = useState(false)
  const [chosenOpt, setChosenOpt] = useState(null)
  const allTags = useAllTags(ipaWords)

  // Phím tắt (bản máy tính): 1–4 chọn đáp án; Enter/Space sang câu tiếp sau khi đã trả lời.
  const inQuestion = stage === 'question'
  useShortcut(
    ANSWER_KEYS,
    (e) => {
      const opt = questions[index]?.options[digitOf(e) - 1]
      if (opt) handleAnswer(opt)
    },
    { enabled: inQuestion && !answered },
  )
  useShortcut(['enter', 'space'], () => nextQuestion(), { enabled: inQuestion && answered, activation: true })

  if (ipaWords.length < 4) {
    return (
      <EmptyState
        icon="✍️"
        title={t('ipa:quiz.empty.title')}
        sub={t('ipa:quiz.empty.sub')}
        actionLabel={t('ipa:addWord')}
        onAction={() => onSelectTab?.('add')}
      />
    )
  }

  function startQuiz() {
    let pool = ipaWords.slice()
    const deckIds = deckIdsForFilter(deckFilter, decks)
    if (deckIds) pool = pool.filter((w) => deckIds.has(w.deck_id))
    if (tagFilter !== 'all')
      pool = pool.filter((w) => (w.tags || []).some((tag) => tag.toLowerCase() === tagFilter.toLowerCase()))
    if (pool.length < 4) {
      toast(t('ipa:quiz.notEnoughWords'), 'error')
      return
    }

    setQuestions(buildIpaQuestions(pool, count, direction))
    setIndex(0)
    setCorrectCount(0)
    setAnswered(false)
    setChosenOpt(null)
    setStage('question')
  }

  function handleAnswer(opt) {
    if (answered) return
    setAnswered(true)
    setChosenOpt(opt.optId)
    const q = questions[index]
    if (opt.optId === q.correctOptId) setCorrectCount((c) => c + 1)
  }

  function nextQuestion() {
    if (index === questions.length - 1) {
      setStage('result')
    } else {
      setIndex((i) => i + 1)
      setAnswered(false)
      setChosenOpt(null)
    }
  }

  if (stage === 'setup') {
    return (
      <Card className={cn('mx-auto w-full max-w-md gap-4', MOTION.enter)}>
        <DeckTagFilterFields
          decks={decks}
          chapters={chapters}
          deckValue={deckFilter}
          onDeckChange={setDeckFilter}
          allTags={allTags}
          tagValue={tagFilter}
          onTagChange={setTagFilter}
        />
        <Field>
          <span id="ipa-direction-label" className={GROUP_LABEL}>
            {t('ipa:quiz.directionLabel')}
          </span>
          <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="ipa-direction-label">
            {DIRECTION_OPTIONS.map((d) => (
              <Button
                key={d.id}
                variant={direction === d.id ? 'default' : 'outline'}
                className="min-w-0 px-2"
                aria-pressed={direction === d.id}
                onClick={() => setDirection(d.id)}
              >
                {t(d.labelKey)}
              </Button>
            ))}
          </div>
        </Field>
        <Field>
          <span id="ipa-count-label" className={GROUP_LABEL}>
            {t('ipa:quiz.countLabel')}
          </span>
          <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="ipa-count-label">
            {COUNT_OPTIONS.map((n) => (
              <Button
                key={n}
                variant={count === n ? 'default' : 'outline'}
                className="min-w-0 px-2"
                aria-pressed={count === n}
                onClick={() => setCount(n)}
              >
                {t('ipa:quiz.countOption', { count: n })}
              </Button>
            ))}
          </div>
        </Field>
        <Button size="lg" className="w-full" onClick={startQuiz}>
          {t('common:actions.start')}
        </Button>
      </Card>
    )
  }

  if (stage === 'result') {
    const total = questions.length
    const pct = Math.round((correctCount / total) * 100)
    return (
      <Card className={cn('mx-auto max-w-md items-center gap-2 py-8 text-center', MOTION.enter)}>
        <div className="text-sm text-muted-foreground">{t('ipa:quiz.result.title')}</div>
        <div className="font-serif text-[52px] leading-none font-bold text-gold-text">
          {correctCount}/{total}
        </div>
        <div className="text-muted-foreground">{t('ipa:quiz.result.accuracy', { percent: pct })}</div>
        <p className="mt-2 mb-4 text-sm leading-relaxed text-muted-foreground">{resultMessage(pct)}</p>
        <Button size="lg" className="w-full sm:w-auto" onClick={() => setStage('setup')}>
          {t('ipa:quiz.result.retry')}
        </Button>
      </Card>
    )
  }

  // stage === 'question'
  const q = questions[index]
  const isLast = index === questions.length - 1
  const isWordToIpa = q.direction === 'wordToIpa'
  return (
    <div className={cn('mx-auto max-w-[520px]', MOTION.enter)} key={index}>
      <div className="mb-2.5 text-[13px] text-muted-foreground">
        {t('ipa:quiz.progress', { current: index + 1, total: questions.length })}
      </div>
      {isWordToIpa ? (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="min-w-0 font-serif text-[32px] leading-tight font-semibold break-words">{q.word.word}</div>
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            onClick={() => speakWord(q.word.word, q.word.audio_url)}
            aria-label={t('ipa:quiz.speak')}
          >
            <Volume2 aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <div className="mb-5 font-mono text-3xl font-semibold break-words">{q.word.ipa}</div>
      )}
      <div className="flex flex-col gap-2.5" role="group" aria-label={t('ipa:quiz.optionsLabel')}>
        {q.options.map((opt, optIndex) => {
          // Trạng thái đúng/sai không chỉ báo bằng màu: kèm icon và câu chữ cho trình đọc màn hình.
          const isCorrect = answered && opt.optId === q.correctOptId
          const isWrong = answered && !isCorrect && opt.optId === chosenOpt
          return (
            <Button
              key={opt.optId}
              variant={isWrong ? 'destructive' : 'outline'}
              // disabled:opacity-100: sau khi trả lời mọi lựa chọn bị khoá nhưng vẫn phải đọc rõ đáp án.
              className={cn(
                'h-auto min-h-[52px] justify-start px-4 py-3 text-left text-[15px] font-normal whitespace-normal disabled:opacity-100',
                isCorrect && cn('border-success bg-success font-semibold text-background', MOTION.correct),
                isWrong && cn('font-semibold', MOTION.shake),
              )}
              disabled={answered}
              onClick={() => handleAnswer(opt)}
            >
              <OptionKey index={optIndex} />
              <span className={cn('min-w-0 flex-1 break-words', isWordToIpa && 'font-mono')}>{opt.text}</span>
              {isCorrect && <Check className="size-5" aria-hidden="true" />}
              {isWrong && <X className="size-5" aria-hidden="true" />}
              {isCorrect && <span className="sr-only">{t('ipa:quiz.correctSuffix')}</span>}
              {isWrong && <span className="sr-only">{t('ipa:quiz.wrongSuffix')}</span>}
            </Button>
          )
        })}
      </div>
      {answered && !isWordToIpa && (
        <Button variant="outline" size="sm" className="mt-3" onClick={() => speakWord(q.word.word, q.word.audio_url)}>
          <Volume2 aria-hidden="true" />
          {t('ipa:quiz.speakCorrect')}
        </Button>
      )}
      <div className="sr-only" role="status" aria-live="polite">
        {answered &&
          (chosenOpt === q.correctOptId
            ? t('ipa:quiz.liveCorrect')
            : t('ipa:quiz.liveWrong', { answer: q.options.find((o) => o.optId === q.correctOptId)?.text }))}
      </div>
      {/* min-h giữ chỗ cho nút để bố cục không nhảy khi nút hiện ra sau lúc trả lời. */}
      <div className="mt-5 flex min-h-12 justify-end">
        {answered && (
          <Button size="lg" className="w-full sm:w-auto" onClick={nextQuestion}>
            {isLast ? t('ipa:quiz.seeResult') : t('ipa:quiz.next')}
          </Button>
        )}
      </div>
      <div className="mt-4 hidden text-center text-xs text-muted-foreground min-[721px]:block">
        <Trans i18nKey="ipa:quiz.shortcuts" components={{ kbd: <Kbd /> }} />
      </div>
    </div>
  )
}

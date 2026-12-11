import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { useData } from '../contexts/useData'
import { useToast } from '../contexts/useToast'
import { useAllTags } from '../hooks/useAllTags'
import { shuffle } from '../lib/srs'
import { pickDistractors, pickQuizTargets } from '../lib/quizDistractors'
import { resultMessage } from '../lib/resultMessage'
import DeckTagFilterFields from './DeckTagFilterFields'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import { MOTION } from '../lib/motion'
import { ANSWER_KEYS, digitOf, useShortcut } from '../hooks/useShortcut'
import { useAnswerTimer } from '../hooks/useAnswerTimer'
import FocusColumn from './FocusColumn'
import OptionKey from './OptionKey'
import { deckIdsForFilter } from '../lib/chapters'

const COUNT_OPTIONS = [5, 10, 20]

export default function QuizPanel({ onSelectTab }) {
  const { t } = useTranslation()
  const { decks, chapters, words, patchWordLocal, updateWord, logReview } = useData()
  const toast = useToast()
  const [stage, setStage] = useState('setup') // setup | question | result
  const [deckFilter, setDeckFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState('all')
  const [count, setCount] = useState(5)
  const [questions, setQuestions] = useState([])
  const [index, setIndex] = useState(0)
  // Thời gian trả lời mỗi câu — dữ liệu cho lịch ôn thông minh.
  const answerElapsed = useAnswerTimer(`${stage}:${index}`)
  const [correctCount, setCorrectCount] = useState(0)
  const [answered, setAnswered] = useState(false)
  const [chosenOpt, setChosenOpt] = useState(null)
  // Các câu đã trả lời sai trong lượt này: { id, word, ipa, correctText, chosenText }. Giữ lại
  // bản chữ của đáp án đúng và đáp án đã chọn ngay lúc trả lời, vì đến màn kết quả thì
  // `questions` có thể đã bị thay (khi làm lại riêng những từ sai).
  const [misses, setMisses] = useState([])
  const allTags = useAllTags(words)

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

  if (words.length < 4) {
    return (
      <FocusColumn>
        <Header />
        <EmptyState
          icon="✍️"
          title={t('quiz:empty.title')}
          sub={t('quiz:empty.description')}
          actionLabel={t('quiz:empty.action')}
          onAction={() => onSelectTab?.('add')}
        />
      </FocusColumn>
    )
  }

  function startQuiz() {
    let pool = words.slice()
    const deckIds = deckIdsForFilter(deckFilter, decks)
    if (deckIds) pool = pool.filter((w) => deckIds.has(w.deck_id))
    if (tagFilter !== 'all')
      pool = pool.filter((w) => (w.tags || []).some((tag) => tag.toLowerCase() === tagFilter.toLowerCase()))
    if (pool.length < 4) {
      toast(t('quiz:toast.notEnoughWords'), 'error')
      return
    }

    const n = Math.min(count, pool.length)
    beginQuiz(buildQuestions(pickQuizTargets(pool, n), pool))
  }

  // `targets`: những từ sẽ được hỏi. `pool`: nơi lấy đáp án nhiễu (rộng hơn targets cũng được —
  // khi làm lại riêng những từ sai, chỉ có 1–2 từ cần hỏi nhưng vẫn cần 3 đáp án nhiễu).
  function buildQuestions(targets, pool) {
    return targets.map((w) => {
      // Đáp án nhiễu ưu tiên những từ dễ lẫn (cùng chủ đề, chung nhãn, nghĩa dùng chung từ) thay
      // vì ngẫu nhiên — xem src/lib/quizDistractors.js. Đáp án luôn so khớp bằng id của từ, không
      // bằng chữ hiển thị, nên kể cả khi phải lấp bằng từ trùng nghĩa thì chấm vẫn không nhầm.
      const options = shuffle([
        { optId: w.id, text: w.meaning },
        ...pickDistractors(w, pool).map((d) => ({ optId: d.id, text: d.meaning })),
      ])
      return { word: w, options, correctOptId: w.id }
    })
  }

  function beginQuiz(qs) {
    setQuestions(qs)
    setIndex(0)
    setCorrectCount(0)
    setAnswered(false)
    setChosenOpt(null)
    setMisses([])
    setStage('question')
  }

  // Làm lại chỉ những từ vừa sai. Lấy bản MỚI của từ trong `words` (không dùng lại object cũ
  // trong `misses`) để số đếm quiz_correct/quiz_wrong cộng tiếp từ giá trị hiện tại.
  function retryMissed() {
    const missedIds = new Set(misses.map((m) => m.id))
    const targets = words.filter((w) => missedIds.has(w.id))
    if (targets.length === 0) return
    beginQuiz(buildQuestions(shuffle(targets), words))
  }

  function handleAnswer(opt) {
    if (answered) return
    setAnswered(true)
    setChosenOpt(opt.optId)
    const q = questions[index]
    const isCorrect = opt.optId === q.correctOptId
    if (isCorrect) setCorrectCount((c) => c + 1)
    else
      setMisses((prev) => [
        ...prev,
        {
          id: q.word.id,
          word: q.word.word,
          ipa: q.word.ipa,
          correctText: q.options.find((o) => o.optId === q.correctOptId)?.text ?? q.word.meaning,
          chosenText: opt.text,
        },
      ])

    const patch = isCorrect
      ? { quiz_correct: (q.word.quiz_correct || 0) + 1 }
      : { quiz_wrong: (q.word.quiz_wrong || 0) + 1 }
    patchWordLocal(q.word.id, patch)
    updateWord(q.word.id, patch)
    // Tính vào mục tiêu ngày và chuỗi ngày học — vài phút làm quiz lúc rảnh cũng là đã học.
    logReview(q.word.id, isCorrect ? 2 : 0, 'recognition', 'quiz', {
      answerMs: answerElapsed(),
      wrongAnswer: isCorrect ? undefined : opt.text,
    })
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
      <FocusColumn>
        <Header />
        <Card className={cn('gap-4', MOTION.enter)}>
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
            {/* Đây là tiêu đề cho 1 NHÓM nút (role="group" bên dưới), không gắn với 1 ô nhập cụ
                thể nào — dùng <span> + aria-labelledby thay vì <label htmlFor>, vì <label>
                đúng chuẩn HTML/ARIA chỉ nên dùng khi có 1 control để gắn (input/select...). */}
            <span id="quiz-count-label" className="text-sm leading-none font-medium">
              {t('quiz:setup.countLabel')}
            </span>
            <div className="flex gap-2.5" role="group" aria-labelledby="quiz-count-label">
              {COUNT_OPTIONS.map((n) => (
                <Button
                  key={n}
                  variant={count === n ? 'default' : 'outline'}
                  className="min-w-0 flex-1 px-2"
                  aria-pressed={count === n}
                  onClick={() => setCount(n)}
                >
                  {t('quiz:setup.countOption', { count: n })}
                </Button>
              ))}
            </div>
          </Field>
          <Button size="lg" className="w-full" onClick={startQuiz}>
            {t('common:actions.start')}
          </Button>
        </Card>
      </FocusColumn>
    )
  }

  if (stage === 'result') {
    const total = questions.length
    const pct = Math.round((correctCount / total) * 100)
    return (
      <FocusColumn>
        <Header />
        <Card className={cn('items-center py-8 text-center', MOTION.enter)}>
          <div className="text-sm text-muted-foreground">{t('quiz:result.title')}</div>
          <div className="my-2.5 font-serif text-[52px] leading-none font-bold text-gold-text">
            {correctCount}/{total}
          </div>
          <div className="text-muted-foreground">{t('quiz:result.accuracy', { pct })}</div>
          <p className="mt-3.5 mb-6 text-sm leading-relaxed text-muted-foreground">{resultMessage(pct)}</p>
          <Button size="lg" onClick={() => setStage('setup')}>
            {t('quiz:result.retry')}
          </Button>
        </Card>
        {/* Chỉ biết "sai 3 câu" thì không học được gì. Liệt kê rõ sai từ nào, đáp án đúng là gì,
            mình đã chọn gì — rồi cho làm lại ngay đúng những từ đó. */}
        {misses.length > 0 && (
          <Card className={cn('mt-4 gap-3', MOTION.enter)}>
            <h2 className="text-base font-semibold">{t('quiz:result.missedTitle', { count: misses.length })}</h2>
            <ul className="grid gap-2.5">
              {misses.map((m) => (
                <li key={m.id} className="rounded-lg border bg-secondary/40 px-3 py-2.5">
                  <div className="font-serif text-lg leading-tight font-semibold break-words">{m.word}</div>
                  {m.ipa && <div className="mt-0.5 font-mono text-[13px] text-muted-foreground">{m.ipa}</div>}
                  <div className="mt-1.5 text-sm break-words text-success-text">
                    {t('quiz:result.correctAnswer', { answer: m.correctText })}
                  </div>
                  <div className="text-sm break-words text-muted-foreground">
                    {t('quiz:result.yourAnswer', { answer: m.chosenText })}
                  </div>
                </li>
              ))}
            </ul>
            <Button variant="outline" size="lg" className="w-full" onClick={retryMissed}>
              {t('quiz:result.retryMissed', { count: misses.length })}
            </Button>
          </Card>
        )}
      </FocusColumn>
    )
  }

  // stage === 'question'
  const q = questions[index]
  const isLast = index === questions.length - 1
  return (
    <FocusColumn>
      <Header />
      {/* key={index} — ép React coi mỗi câu hỏi là 1 DOM node mới, để hiệu ứng hiện dần
          (vốn chỉ chạy khi phần tử vừa được gắn vào DOM) chạy lại cho từng câu, không chỉ lúc
          vào/ra khỏi màn "câu hỏi" nói chung. */}
      <div className={cn(MOTION.enter)} key={index}>
        <div className="mb-2.5 text-[13px] text-muted-foreground">
          {t('quiz:question.progress', { current: index + 1, total: questions.length })}
        </div>
        <div className="mb-5">
          <div className="font-serif text-[32px] leading-tight font-semibold break-words">{q.word.word}</div>
          {q.word.ipa && <div className="mt-1 font-mono text-[13px] text-muted-foreground">{q.word.ipa}</div>}
        </div>
        <div className="flex flex-col gap-2.5">
          {q.options.map((opt, index2) => {
            let state = 'idle'
            let stateText = ''
            if (answered && opt.optId === q.correctOptId) {
              state = 'correct'
              stateText = t('quiz:question.optionCorrect')
            } else if (answered && opt.optId === chosenOpt) {
              state = 'wrong'
              stateText = t('quiz:question.optionWrong')
            }
            return (
              <Button
                key={opt.optId}
                variant="outline"
                data-state={state}
                // disabled:opacity-100 — sau khi trả lời cả 4 nút đều bị khoá, nhưng đáp án vẫn phải
                // đọc rõ (nhất là nút đúng/sai), không được mờ đi như nút bị khoá thông thường.
                className={cn(
                  'h-auto min-h-[52px] w-full justify-start rounded-xl px-4 py-3 text-left text-[15px] leading-snug font-normal whitespace-normal disabled:opacity-100',
                  state === 'correct' && cn('border-success bg-success/15', MOTION.correct),
                  state === 'wrong' && cn('border-destructive bg-destructive/15', MOTION.shake),
                )}
                disabled={answered}
                onClick={() => handleAnswer(opt)}
              >
                <OptionKey index={index2} />
                <span className="min-w-0 flex-1 break-words">
                  {opt.text}
                  {/* Icon ✓/✗ bên cạnh bị ẩn với trình đọc màn hình — chữ ẩn này nói rõ đúng/sai
                      thay cho màu và icon. */}
                  {stateText && <span className="sr-only">{stateText}</span>}
                </span>
                {state === 'correct' && <Check className="size-5 text-success-text" aria-hidden="true" />}
                {state === 'wrong' && <X className="size-5 text-destructive-foreground" aria-hidden="true" />}
              </Button>
            )
          })}
        </div>
        {/* Thông báo đúng/sai ngay khi trả lời — aria-live để trình đọc màn hình tự đọc mà
            không cần người dùng phải dò tìm xem đáp án nào vừa đổi màu. */}
        <div className="sr-only" role="status" aria-live="polite">
          {answered &&
            (chosenOpt === q.correctOptId
              ? t('quiz:question.announceCorrect')
              : t('quiz:question.announceWrong', {
                  answer: q.options.find((o) => o.optId === q.correctOptId)?.text,
                }))}
        </div>
        {/* min-h giữ chỗ sẵn cho nút "Câu tiếp" để bố cục không nhảy khi nút hiện ra. */}
        <div className="mt-5 flex min-h-12 justify-end">
          {answered && (
            <Button size="lg" className="w-full sm:w-auto" onClick={nextQuestion}>
              {isLast ? t('quiz:question.seeResult') : t('quiz:question.next')}
            </Button>
          )}
        </div>
        {/* Phím tắt chỉ có ích khi có bàn phím — ẩn trên màn hẹp. */}
        <div className="mt-4 hidden text-center text-xs text-muted-foreground min-[721px]:block">
          <Trans i18nKey="quiz:question.shortcuts" components={{ kbd: <Kbd /> }} />
        </div>
      </div>
    </FocusColumn>
  )
}

function Header() {
  const { t } = useTranslation()
  return <PageHeader title={t('quiz:header.title')} description={t('quiz:header.description')} />
}

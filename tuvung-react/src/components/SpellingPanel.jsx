import { useEffect, useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useData } from '../contexts/useData'
import { useToast } from '../contexts/useToast'
import { useAllTags } from '../hooks/useAllTags'
import { shuffle } from '../lib/srs'
import { resultMessage } from '../lib/resultMessage'
import { speakWord } from '../lib/dictionary'
import { blankExample } from '../lib/textMask'
import DeckTagFilterFields from './DeckTagFilterFields'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import { MOTION } from '../lib/motion'
import { useShortcut } from '../hooks/useShortcut'
import { useAnswerTimer } from '../hooks/useAnswerTimer'
import FocusColumn from './FocusColumn'
import { deckIdsForFilter } from '../lib/chapters'

const COUNT_OPTIONS = [5, 10, 20]

export default function SpellingPanel({ onSelectTab }) {
  const { t } = useTranslation()
  const { decks, chapters, words, logReview } = useData()
  const toast = useToast()
  const [stage, setStage] = useState('setup') // setup | question | result
  const [deckFilter, setDeckFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState('all')
  const [count, setCount] = useState(10)
  const [questions, setQuestions] = useState([])
  const [index, setIndex] = useState(0)
  // Thời gian trả lời mỗi câu — dữ liệu cho lịch ôn thông minh.
  const answerElapsed = useAnswerTimer(`${stage}:${index}`)
  const [correctCount, setCorrectCount] = useState(0)
  const [input, setInput] = useState('')
  const [checked, setChecked] = useState(false)
  const [wasCorrect, setWasCorrect] = useState(false)
  const inputRef = useRef(null)
  const allTags = useAllTags(words)

  useEffect(() => {
    if (stage === 'question' && !checked) inputRef.current?.focus()
  }, [stage, index, checked])

  // Sau khi đã kiểm tra, ô nhập bị khoá nên không gửi form bằng Enter được nữa — bắt Enter riêng ở
  // đây để vẫn gõ Enter liên tục sang từ tiếp theo.
  useShortcut('enter', () => handleNext(), { enabled: stage === 'question' && checked, activation: true })

  if (words.length === 0) {
    return (
      <FocusColumn>
        <Header />
        <EmptyState
          icon="✏️"
          title={t('spelling:empty.title')}
          sub={t('spelling:empty.description')}
          actionLabel={t('spelling:empty.action')}
          onAction={() => onSelectTab?.('add')}
        />
      </FocusColumn>
    )
  }

  function startPractice() {
    let pool = words.slice()
    const deckIds = deckIdsForFilter(deckFilter, decks)
    if (deckIds) pool = pool.filter((w) => deckIds.has(w.deck_id))
    if (tagFilter !== 'all')
      pool = pool.filter((w) => (w.tags || []).some((tag) => tag.toLowerCase() === tagFilter.toLowerCase()))
    if (pool.length === 0) {
      toast(t('spelling:toast.noWords'), 'error')
      return
    }

    const n = Math.min(count, pool.length)
    const chosen = shuffle(pool).slice(0, n)
    setQuestions(chosen)
    setIndex(0)
    setCorrectCount(0)
    setInput('')
    setChecked(false)
    setStage('question')
  }

  function handleCheck(e) {
    e?.preventDefault()
    if (checked) return
    const q = questions[index]
    const ok = input.trim().toLowerCase() === q.word.trim().toLowerCase()
    setWasCorrect(ok)
    setChecked(true)
    if (ok) setCorrectCount((c) => c + 1)
    // Gõ lại từ tiếng Anh từ nghĩa = nhớ chiều Việt→Anh. Tính vào mục tiêu ngày và chuỗi ngày học.
    logReview(q.id, ok ? 2 : 0, 'production', 'spelling', {
      answerMs: answerElapsed(),
      wrongAnswer: ok ? undefined : input,
    })
  }

  function handleNext() {
    if (index === questions.length - 1) {
      setStage('result')
    } else {
      setIndex((i) => i + 1)
      setInput('')
      setChecked(false)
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
            <span id="spelling-count-label" className="text-sm leading-none font-medium">
              {t('spelling:setup.countLabel')}
            </span>
            <div className="flex gap-2.5" role="group" aria-labelledby="spelling-count-label">
              {COUNT_OPTIONS.map((n) => (
                <Button
                  key={n}
                  variant={count === n ? 'default' : 'outline'}
                  className="min-w-0 flex-1 px-2"
                  aria-pressed={count === n}
                  onClick={() => setCount(n)}
                >
                  {t('spelling:setup.countOption', { count: n })}
                </Button>
              ))}
            </div>
          </Field>
          <Button size="lg" className="w-full" onClick={startPractice}>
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
          <div className="text-sm text-muted-foreground">{t('spelling:result.title')}</div>
          <div className="my-2.5 font-serif text-[52px] leading-none font-bold text-gold-text">
            {correctCount}/{total}
          </div>
          <div className="text-muted-foreground">{t('spelling:result.accuracy', { pct })}</div>
          <p className="mt-3.5 mb-6 text-sm leading-relaxed text-muted-foreground">{resultMessage(pct)}</p>
          <Button size="lg" onClick={() => setStage('setup')}>
            {t('spelling:result.retry')}
          </Button>
        </Card>
      </FocusColumn>
    )
  }

  // stage === 'question'
  const q = questions[index]
  const maskedExample = q.example ? blankExample(q.example, q.word) : ''
  const isLast = index === questions.length - 1

  return (
    <FocusColumn>
      <Header />
      {/* key={index} — cùng lý do như QuizPanel: ép remount để hiệu ứng hiện dần chạy lại
          cho từng từ, không chỉ lúc vào/ra màn "câu hỏi" nói chung. */}
      <div className={cn('text-center', MOTION.enter)} key={index}>
        <div className="mb-2.5 text-[13px] text-muted-foreground">
          {t('spelling:question.progress', { current: index + 1, total: questions.length })}
        </div>
        <div className="mb-2.5 font-serif text-[26px] leading-snug font-semibold break-words">{q.meaning}</div>
        {maskedExample && (
          <div className="mb-4 text-sm leading-relaxed text-muted-foreground italic">"{maskedExample}"</div>
        )}

        <Button
          variant="outline"
          size="icon"
          className="mx-auto mb-5 flex rounded-full"
          onClick={() => speakWord(q.word, q.audio_url)}
          aria-label={t('spelling:question.listen')}
        >
          <Volume2 aria-hidden="true" />
        </Button>

        <form onSubmit={handleCheck} className="flex gap-2.5">
          <Input
            ref={inputRef}
            type="text"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={checked}
            placeholder={t('spelling:question.placeholder')}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            // disabled:opacity-100 — ô bị khoá sau khi kiểm tra nhưng vẫn phải đọc rõ chữ vừa gõ
            // để so với đáp án đúng bên dưới.
            className={cn(
              'flex-1 text-center font-mono tracking-wide disabled:opacity-100',
              checked &&
                (wasCorrect
                  ? cn('border-success bg-success/10', MOTION.correct)
                  : cn('border-destructive bg-destructive/10', MOTION.shake)),
            )}
          />
          {!checked ? (
            <Button type="submit" disabled={!input.trim()}>
              {t('spelling:question.check')}
            </Button>
          ) : (
            <Button onClick={handleNext}>
              {isLast ? t('spelling:question.seeResult') : t('spelling:question.next')}
            </Button>
          )}
        </form>

        {checked && (
          <div
            className={cn(
              'mt-4 text-[15px] font-semibold',
              wasCorrect ? 'text-success-text' : 'text-destructive-foreground',
            )}
            role="status"
            aria-live="polite"
          >
            {wasCorrect ? (
              t('spelling:question.correct')
            ) : (
              <Trans i18nKey="spelling:question.wrong" values={{ answer: q.word }} components={{ b: <strong /> }} />
            )}
          </div>
        )}
      </div>
    </FocusColumn>
  )
}

function Header() {
  const { t } = useTranslation()
  return <PageHeader title={t('spelling:header.title')} description={t('spelling:header.description')} />
}

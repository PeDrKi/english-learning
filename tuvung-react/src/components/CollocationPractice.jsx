import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useCollocations } from '../contexts/useCollocations'
import { BLANK, buildQuestion, isCorrectAnswer } from '../lib/collocationQuiz'
import { wrongForm } from '../lib/collocations'
import { GRADE_INFO } from '../lib/grades'
import { MOTION } from '../lib/motion'
import { duePhraseIds } from '../lib/phraseQueue'
import { computeNextInterval, formatInterval } from '../lib/srs'
import EmptyState from './EmptyState'

// Luyện collocation — 3 chế độ trên cùng một lịch ôn FSRS (phrase_progress):
//   choice    — chọn phần còn thiếu trong 4 đáp án (nhiễu lấy từ "lỗi hay gặp"); mặc định
//   typing    — tự gõ phần còn thiếu (nhớ sâu hơn)
//   flashcard — nhìn nghĩa + từ gốc, tự nhớ lại cấu trúc rồi tự chấm 4 mức như màn Học
// Hai chế độ làm bài tự chấm: đúng = "Tốt" (2), sai = "Quên" (0) và gặp lại cuối phiên. Mọi lượt
// đều ghi nhật ký ôn → tính vào mục tiêu ngày và chuỗi ngày học (source 'quiz' / 'study').
const PRACTICE_MODES = ['choice', 'typing', 'flashcard']
const MODE_KEY = 'tv_collocation_mode'
const GOOD = 2
const AGAIN = 0

function readMode() {
  try {
    const saved = localStorage.getItem(MODE_KEY)
    return PRACTICE_MODES.includes(saved) ? saved : 'choice'
  } catch {
    return 'choice'
  }
}

function saveMode(mode) {
  try {
    localStorage.setItem(MODE_KEY, mode)
  } catch {
    // Trình duyệt chặn lưu trữ → lần sau về mặc định, không ảnh hưởng việc luyện.
  }
}

export default function CollocationPractice({ kind, onBack }) {
  const { t } = useTranslation()
  const { collocations, gradeCollocation } = useCollocations()
  const items = useMemo(() => collocations.filter((c) => c.kind === kind), [collocations, kind])
  const byId = useMemo(() => new Map(items.map((c) => [c.id, c])), [items])
  const [mode, setModeState] = useState(readMode)
  // Hàng đợi chốt một lần mỗi phiên (như PhraseStudy): chấm làm đổi due_at, tính lại sẽ nhảy thẻ.
  const [queue, setQueue] = useState(() => duePhraseIds(items))
  const [done, setDone] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [answered, setAnswered] = useState(null) // { value, ok } sau khi trả lời (choice/typing)
  const [revealed, setRevealed] = useState(false) // flashcard đã lật
  const [typed, setTyped] = useState('')
  const inputRef = useRef(null)
  const nextRef = useRef(null)

  const current = queue.length > 0 ? byId.get(queue[0]) : null
  // Câu hỏi dựng một lần cho mỗi thẻ: đáp án không bị xáo lại khi component vẽ lại.
  const question = useMemo(() => (current ? buildQuestion(current, items) : null), [current?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const dueLater = useMemo(() => duePhraseIds(items).length, [items])

  // Bàn phím: thẻ mới ở chế độ gõ → con trỏ vào ô nhập; trả lời xong → Enter là sang câu tiếp.
  useEffect(() => {
    if (answered) nextRef.current?.focus()
    else if (mode === 'typing') inputRef.current?.focus()
  }, [answered, mode, current?.id])

  function setMode(next) {
    setModeState(next)
    saveMode(next)
    setAnswered(null)
    setRevealed(false)
    setTyped('')
  }

  async function grade(quality) {
    // eslint-disable-next-line react/purity
    const now = Date.now()
    const next = computeNextInterval(current, quality, now)
    await gradeCollocation(current.id, {
      quality,
      source: mode === 'flashcard' ? 'study' : 'quiz',
      stability: next.stability,
      difficulty: next.difficulty,
      interval_days: next.interval_days,
      repetitions: next.repetitions,
      due_at: new Date(now + next.dueMs).toISOString(),
      last_reviewed_at: new Date(now).toISOString(),
    })
    setDone((n) => n + 1)
    setAnswered(null)
    setRevealed(false)
    setTyped('')
    // Sai / "Quên" → gặp lại cuối phiên.
    setQueue((prev) => (quality === AGAIN ? [...prev.slice(1), prev[0]] : prev.slice(1)))
  }

  function answer(value) {
    if (answered) return
    const ok = isCorrectAnswer(value, current.answer)
    if (ok) setCorrect((n) => n + 1)
    setAnswered({ value, ok })
  }

  if (!current) {
    return (
      <EmptyState
        icon={done > 0 ? '✅' : '🕒'}
        title={done > 0 ? t('collocations:practice.doneTitle') : t('collocations:practice.noneDueTitle')}
        sub={
          done > 0
            ? t('collocations:practice.doneText', { count: done, correct })
            : t('collocations:practice.noneDueText')
        }
        actionLabel={dueLater > 0 ? t('collocations:practice.again') : t('collocations:practice.back')}
        onAction={() => (dueLater > 0 ? setQueue(duePhraseIds(items)) : onBack())}
      />
    )
  }

  const isQuiz = mode !== 'flashcard'
  return (
    <div className="mx-auto grid w-full max-w-[560px] gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label={t('collocations:practice.modeLabel')} className="flex flex-wrap gap-1.5">
          {PRACTICE_MODES.map((m) => (
            <Button
              key={m}
              size="sm"
              variant={mode === m ? 'default' : 'outline'}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {t(`collocations:practice.modes.${m}`)}
            </Button>
          ))}
        </div>
        <span className="text-[13px] text-muted-foreground">
          {t('collocations:practice.progress', { current: done + 1, total: done + queue.length })}
        </span>
      </div>

      <Card className={cn('gap-3 px-5 py-7 text-center', MOTION.enter)} key={current.id + mode}>
        <div className="text-sm break-words text-muted-foreground">{current.meaning}</div>
        {isQuiz && question.blank ? (
          <div lang="en" className="font-serif text-xl leading-snug break-words">
            {question.blank.before}
            <span className="font-semibold text-gold-text">{answered ? current.answer : BLANK}</span>
            {question.blank.after}
          </div>
        ) : (
          <div lang="en" className="font-serif text-2xl leading-snug font-semibold break-words">
            {current.headword}{' '}
            <span className="text-gold-text">
              {(isQuiz && answered) || (!isQuiz && revealed) ? current.answer : BLANK}
            </span>
          </div>
        )}

        {(answered || revealed) && (
          <div className="mt-1 grid gap-1.5 border-t pt-3 text-sm">
            {answered && (
              <div className={cn('font-medium', answered.ok ? 'text-success' : 'text-destructive')} role="status">
                {answered.ok
                  ? t('collocations:practice.correct')
                  : t('collocations:practice.wrong', { answer: current.answer })}
              </div>
            )}
            <div lang="en" className="font-semibold break-words">
              {current.pattern}
            </div>
            {current.usage_context && (
              <div className="text-[13px] break-words text-muted-foreground">{current.usage_context}</div>
            )}
            {current.example && (
              <div lang="en" className="break-words italic">
                "{current.example}"
              </div>
            )}
            {current.mistakes?.length > 0 && (
              <div className="text-[13px] break-words text-destructive">
                {t('collocations:row.avoid')}{' '}
                <span lang="en">{current.mistakes.map((m) => `✗ ${wrongForm(current, m)}`).join(' · ')}</span>
              </div>
            )}
          </div>
        )}
      </Card>

      {mode === 'choice' && !answered && (
        <div className="grid gap-2 sm:grid-cols-2">
          {question.options.map((opt) => (
            <Button
              key={opt}
              variant="outline"
              size="lg"
              lang="en"
              className="h-auto min-h-12"
              onClick={() => answer(opt)}
            >
              {opt}
            </Button>
          ))}
        </div>
      )}

      {mode === 'typing' && !answered && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (typed.trim()) answer(typed)
          }}
        >
          <Input
            ref={inputRef}
            lang="en"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label={t('collocations:practice.typeLabel')}
            placeholder={t('collocations:practice.typePlaceholder')}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <Button type="submit" disabled={!typed.trim()}>
            {t('collocations:practice.check')}
          </Button>
        </form>
      )}

      {isQuiz && answered && (
        <Button ref={nextRef} size="lg" className="h-13 w-full" onClick={() => grade(answered.ok ? GOOD : AGAIN)}>
          {t('collocations:practice.next')}
        </Button>
      )}

      {!isQuiz &&
        (revealed ? (
          <div className="grid grid-cols-4 gap-2">
            {GRADE_INFO.map((g) => (
              <button key={g.q} type="button" className={`grade-btn ${g.cls}`} onClick={() => grade(g.q)}>
                <span className="lbl">{t(g.labelKey)}</span>
                <span className="interval">{formatInterval(current, g.q)}</span>
              </button>
            ))}
          </div>
        ) : (
          <Button size="lg" className="h-13 w-full" onClick={() => setRevealed(true)}>
            {t('collocations:practice.reveal')}
          </Button>
        ))}

      <Button variant="ghost" className="justify-self-center" onClick={onBack}>
        {t('collocations:practice.back')}
      </Button>
    </div>
  )
}

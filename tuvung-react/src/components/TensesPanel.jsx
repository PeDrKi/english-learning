import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { BookOpen, Check, ChevronDown, PencilLine, Shuffle, Volume2, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Table, TableBody, TableCell, TableHead, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { useData } from '../contexts/useData'
import { resultMessage } from '../lib/resultMessage'
import { speakWord } from '../lib/dictionary'
import { TENSES, TENSE_GROUPS } from '../lib/tenses'
import { buildTenseQuestions, pickWord } from '../lib/tenseQuiz'
import PageHeader from './PageHeader'
import { MOTION } from '../lib/motion'
import { ANSWER_KEYS, digitOf, useShortcut } from '../hooks/useShortcut'
import OptionKey from './OptionKey'

const COUNT_OPTIONS = [5, 8, 12]
const GROUP_FILTER_OPTIONS = [
  { id: 'all', labelKey: 'tenses:groups.all' },
  ...TENSE_GROUPS.map((g) => ({ id: g.id, labelKey: g.labelKey })),
]
const VIEWS = [
  { id: 'list', Icon: BookOpen, labelKey: 'tenses:views.list' },
  { id: 'quiz', Icon: PencilLine, labelKey: 'tenses:views.quiz' },
]
const STRUCTURE_ROWS = [
  { key: 'aff', labelKey: 'tenses:forms.aff' },
  { key: 'neg', labelKey: 'tenses:forms.neg' },
  { key: 'q', labelKey: 'tenses:forms.q' },
]

const GROUP_LABEL = 'text-sm leading-none font-medium'
// Khung tab vẫn nhận focus bàn phím (mặc định của Radix) nên phải có viền lấy nét nhìn thấy được.
const TAB_PANEL = 'rounded-md focus-visible:ring-[3px] focus-visible:ring-ring/50'

// Tab "12 Thì" — tài liệu ngữ pháp cho người mới (không phải luyện tập bắt buộc hằng ngày như
// Học/Quiz/Chính tả: không có badge nhắc, không tính vào streak, không lưu điểm lên server —
// đúng tinh thần "có luyện tập nhưng không cần hằng ngày" mà người dùng yêu cầu).
export default function TensesPanel() {
  const { t } = useTranslation()
  const [view, setView] = useState('list') // list | quiz

  return (
    <>
      <PageHeader title={t('tenses:header.title')} description={t('tenses:header.description')} />
      {/* activationMode="manual": mũi tên chỉ di chuyển focus giữa các tab, phải Enter/bấm mới đổi tab —
          để lỡ tay nhấn ←/→ khi đang làm bài luyện tập không làm mất bài. */}
      <Tabs value={view} onValueChange={setView} activationMode="manual">
        <TabsList aria-label={t('tenses:views.label')} className="w-full sm:w-fit">
          {VIEWS.map(({ id, Icon, labelKey }) => (
            <TabsTrigger key={id} value={id}>
              <Icon aria-hidden="true" />
              {t(labelKey)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="list" className={TAB_PANEL}>
          <ListView />
        </TabsContent>
        <TabsContent value="quiz" className={TAB_PANEL}>
          <QuizView />
        </TabsContent>
      </Tabs>
    </>
  )
}

// ---------- Bảng 12 thì (tài liệu, có thể xem bất cứ lúc nào) ----------
function ListView() {
  const { t } = useTranslation()
  const { words } = useData()
  return (
    // Máy tính: 3 nhóm thì (Hiện tại / Quá khứ / Tương lai) đứng cạnh nhau như một bảng tra.
    <div className={cn('grid items-start gap-7 @5xl/main:grid-cols-3 @5xl/main:gap-5', MOTION.enter)}>
      {TENSE_GROUPS.map((g) => (
        <section key={g.id}>
          <h2 className="mb-2.5 font-serif text-xl font-semibold">{t(g.labelKey)}</h2>
          <div className="grid gap-2.5">
            {TENSES.filter((tense) => tense.group === g.id).map((tense) => (
              <TenseCard key={tense.id} tense={tense} words={words} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function TenseCard({ tense, words }) {
  const { t } = useTranslation()
  const [word, setWord] = useState(() => pickWord(words))
  const ex = tense.example(word)
  const name = tense.name

  return (
    <Card className="gap-0 p-0">
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-xl px-4 py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <span className="font-serif text-base font-semibold">{name}</span>
            {/* Ở giao diện tiếng Anh tên thì đã chính là tên tiếng Anh — không hiện lặp 2 lần. */}
            {tense.enName !== name && <span className="text-[13px] text-muted-foreground italic">{tense.enName}</span>}
          </span>
          <ChevronDown
            className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </summary>
        <div className="grid gap-4 px-4 pb-4">
          <Table className="text-[13px]">
            <TableBody>
              {STRUCTURE_ROWS.map((r) => (
                <TableRow key={r.key} className="hover:bg-transparent">
                  <TableHead
                    scope="row"
                    className="h-auto w-24 py-2 pl-0 align-top text-[13px] tracking-normal normal-case"
                  >
                    {t(r.labelKey)}
                  </TableHead>
                  <TableCell className="py-2 pr-0 align-top font-mono break-words">{tense.structure[r.key]}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="grid gap-2">
            <div className={GROUP_LABEL}>{t('tenses:card.usage')}</div>
            <ul className="list-disc pl-5 text-sm leading-relaxed">
              {tense.usage.map((u) => (
                <li key={u}>{u}</li>
              ))}
            </ul>
          </div>

          <div className="grid gap-2">
            <div className={GROUP_LABEL}>{t('tenses:card.signals')}</div>
            <div className="flex flex-wrap gap-1.5">
              {tense.signals.map((s) => (
                <Badge key={s} variant="warning">
                  {s}
                </Badge>
              ))}
            </div>
          </div>

          <div className="grid gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={GROUP_LABEL}>{t('tenses:card.exampleLabel', { word })}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setWord(pickWord(words))}
                aria-label={t('tenses:card.shuffleWordLabel')}
              >
                <Shuffle aria-hidden="true" />
                {t('tenses:card.shuffleWord')}
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => speakWord(word)}
                aria-label={t('tenses:card.speakWord', { word })}
              >
                <Volume2 aria-hidden="true" />
              </Button>
            </div>
            <div className="grid gap-1.5">
              {STRUCTURE_ROWS.map((r) => (
                <div key={r.key} className="rounded-md border bg-muted/50 px-3 py-2 text-sm break-words">
                  {ex[r.key]}
                </div>
              ))}
            </div>
          </div>
        </div>
      </details>
    </Card>
  )
}

// ---------- Luyện tập: nhận diện thì qua câu ví dụ (không bắt buộc, không tính streak) ----------
function QuizView() {
  const { t } = useTranslation()
  const { words } = useData()
  const [stage, setStage] = useState('setup') // setup | question | result
  const [group, setGroup] = useState('all')
  const [count, setCount] = useState(8)
  const [questions, setQuestions] = useState([])
  const [index, setIndex] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [answered, setAnswered] = useState(false)
  const [chosenOpt, setChosenOpt] = useState(null)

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

  function startQuiz() {
    setQuestions(buildTenseQuestions(count, group, words))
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
        <Field>
          <span id="tense-group-label" className={GROUP_LABEL}>
            {t('tenses:quiz.scopeLabel')}
          </span>
          {/* 4 lựa chọn không vừa 1 hàng ở màn 360px → 2 cột trên điện thoại. */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-labelledby="tense-group-label">
            {GROUP_FILTER_OPTIONS.map((g) => (
              <Button
                key={g.id}
                variant={group === g.id ? 'default' : 'outline'}
                className="min-w-0 px-2"
                aria-pressed={group === g.id}
                onClick={() => setGroup(g.id)}
              >
                {t(g.labelKey)}
              </Button>
            ))}
          </div>
        </Field>
        <Field>
          <span id="tense-count-label" className={GROUP_LABEL}>
            {t('tenses:quiz.countLabel')}
          </span>
          <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="tense-count-label">
            {COUNT_OPTIONS.map((n) => (
              <Button
                key={n}
                variant={count === n ? 'default' : 'outline'}
                className="min-w-0 px-2"
                aria-pressed={count === n}
                onClick={() => setCount(n)}
              >
                {t('tenses:quiz.countOption', { count: n })}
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
        <div className="text-sm text-muted-foreground">{t('tenses:quiz.result.title')}</div>
        <div className="font-serif text-[52px] leading-none font-bold text-gold-text">
          {correctCount}/{total}
        </div>
        <div className="text-muted-foreground">{t('tenses:quiz.result.accuracy', { percent: pct })}</div>
        <p className="mt-2 mb-4 text-sm leading-relaxed text-muted-foreground">{resultMessage(pct)}</p>
        <Button size="lg" className="w-full sm:w-auto" onClick={() => setStage('setup')}>
          {t('tenses:quiz.result.retry')}
        </Button>
      </Card>
    )
  }

  // stage === 'question'
  const q = questions[index]
  const isLast = index === questions.length - 1
  return (
    <div className={cn('mx-auto max-w-[520px]', MOTION.enter)} key={index}>
      <div className="mb-2.5 text-[13px] text-muted-foreground">
        {t('tenses:quiz.progress', { current: index + 1, total: questions.length })}
      </div>
      <div className="mb-2 text-sm text-muted-foreground">{t('tenses:quiz.prompt')}</div>
      <div className="mb-5 font-serif text-[22px] leading-snug font-semibold break-words">"{q.sentence}"</div>
      <div className="flex flex-col gap-2.5" role="group" aria-label={t('tenses:quiz.optionsLabel')}>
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
              <span className="min-w-0 flex-1 break-words">{opt.text}</span>
              {isCorrect && <Check className="size-5" aria-hidden="true" />}
              {isWrong && <X className="size-5" aria-hidden="true" />}
              {isCorrect && <span className="sr-only">{t('tenses:quiz.correctSuffix')}</span>}
              {isWrong && <span className="sr-only">{t('tenses:quiz.wrongSuffix')}</span>}
            </Button>
          )
        })}
      </div>
      <div className="sr-only" role="status" aria-live="polite">
        {answered &&
          (chosenOpt === q.correctOptId
            ? t('tenses:quiz.liveCorrect')
            : t('tenses:quiz.liveWrong', { answer: q.options.find((o) => o.optId === q.correctOptId)?.text }))}
      </div>
      {/* min-h giữ chỗ cho nút để bố cục không nhảy khi nút hiện ra sau lúc trả lời. */}
      <div className="mt-5 flex min-h-12 justify-end">
        {answered && (
          <Button size="lg" className="w-full sm:w-auto" onClick={nextQuestion}>
            {isLast ? t('tenses:quiz.seeResult') : t('tenses:quiz.next')}
          </Button>
        )}
      </div>
      <div className="mt-4 hidden text-center text-xs text-muted-foreground min-[721px]:block">
        <Trans i18nKey="tenses:quiz.shortcuts" components={{ kbd: <Kbd /> }} />
      </div>
    </div>
  )
}

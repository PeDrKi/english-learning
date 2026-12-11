import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { usePhrases } from '../contexts/usePhrases'
import { computeNextInterval, formatInterval } from '../lib/srs'
import { speakWord } from '../lib/dictionary'
import { MOTION } from '../lib/motion'
import EmptyState from './EmptyState'
import { duePhraseIds } from '../lib/phraseQueue'
import { GRADE_INFO } from '../lib/grades'

// Ôn câu giao tiếp — một chiều: nhìn NGHĨA TIẾNG VIỆT, tự nhớ lại câu tiếng Anh rồi mới lật.
// Đó là cách người ta dùng sổ mẫu câu thật (muốn nói ý này thì nói thế nào), khác với từ vựng
// (còn có chiều nhận diện Anh→Việt). Dùng chung thuật toán SRS ở src/lib/srs.js.

export default function PhraseStudy({ onBack }) {
  const { t } = useTranslation()
  const { phrases, gradePhrase } = usePhrases()
  const [revealed, setRevealed] = useState(false)
  const [done, setDone] = useState(0)
  // Hàng đợi chốt một lần mỗi phiên: chấm điểm làm đổi due_at của câu, nếu tính lại theo
  // `phrases` thì thẻ sẽ tự nhảy chỗ ngay giữa phiên.
  const [queue, setQueue] = useState(() => duePhraseIds(phrases))
  const byId = useMemo(() => new Map(phrases.map((p) => [p.id, p])), [phrases])

  const current = queue.length > 0 ? byId.get(queue[0]) : null
  // useMemo: tránh gọi Date.now() ở mỗi lần render (kết quả không ổn định giữa các lần vẽ).
  const dueLater = useMemo(() => duePhraseIds(phrases).length, [phrases])

  async function grade(quality) {
    if (!current) return
    // Trong trình xử lý sự kiện, không phải lúc render — oxlint không phân biệt được nên phải nói rõ.
    // eslint-disable-next-line react/purity
    const now = Date.now()
    const next = computeNextInterval(current, quality, now)
    await gradePhrase(current.id, {
      quality,
      stability: next.stability,
      difficulty: next.difficulty,
      interval_days: next.interval_days,
      repetitions: next.repetitions,
      due_at: new Date(now + next.dueMs).toISOString(),
      last_reviewed_at: new Date(now).toISOString(),
    })
    setRevealed(false)
    setDone((n) => n + 1)
    // "Quên" → đưa lại cuối hàng đợi để gặp lại ngay trong phiên, như màn Học từ vựng.
    setQueue((prev) => (quality === 0 ? [...prev.slice(1), prev[0]] : prev.slice(1)))
  }

  if (!current) {
    return (
      <div className="grid gap-4">
        <EmptyState
          icon={done > 0 ? '✅' : '🕒'}
          title={done > 0 ? t('phrases:study.doneTitle') : t('phrases:study.noneDueTitle')}
          sub={done > 0 ? t('phrases:study.doneText', { count: done }) : t('phrases:study.noneDueText')}
          actionLabel={dueLater > 0 ? t('phrases:study.again') : t('phrases:study.back')}
          onAction={() => (dueLater > 0 ? setQueue(duePhraseIds(phrases)) : onBack())}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto grid w-full max-w-[560px] gap-4">
      <div className="text-center text-[13px] text-muted-foreground">
        {t('phrases:study.progress', { current: done + 1, total: done + queue.length })}
      </div>

      <Card className={cn('gap-3 py-7 text-center', MOTION.enter)} key={current.id + String(revealed)}>
        <div className="text-[13px] text-muted-foreground">{t('phrases:study.prompt')}</div>
        <div className="font-serif text-xl leading-snug font-semibold break-words">{current.meaning}</div>

        {revealed && (
          <div className="mt-2 grid gap-2 border-t pt-4">
            <div className="text-lg leading-snug break-words">{current.phrase}</div>
            <div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => speakWord(current.phrase, '', { lang: 'en-GB' })}
                aria-label={t('phrases:study.speak')}
              >
                🔊 {t('phrases:study.speak')}
              </Button>
            </div>
            {current.usage_context && (
              <div className="text-[13px] text-muted-foreground break-words">{current.usage_context}</div>
            )}
            {current.example && <div className="text-sm break-words italic">"{current.example}"</div>}
          </div>
        )}
      </Card>

      {revealed ? (
        <div className="grid grid-cols-4 gap-2">
          {/* Dùng chung 4 mức chấm + class màu với màn Học từ vựng (lib/grades.js) — cùng một
              thang điểm thì không nên nhìn khác nhau. */}
          {GRADE_INFO.map((g) => (
            <button key={g.q} type="button" className={`grade-btn ${g.cls}`} onClick={() => grade(g.q)}>
              <span className="lbl">{t(g.labelKey)}</span>
              <span className="interval">{formatInterval(current, g.q)}</span>
            </button>
          ))}
        </div>
      ) : (
        <Button size="lg" className="h-13 w-full" onClick={() => setRevealed(true)}>
          {t('phrases:study.reveal')}
        </Button>
      )}

      <Button variant="ghost" className="justify-self-center" onClick={onBack}>
        {t('phrases:study.back')}
      </Button>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { cn } from '@/lib/utils'
import { useData } from '../contexts/useData'
import { useToast } from '../contexts/useToast'
import { useAllTags } from '../hooks/useAllTags'
import { deckIdsForFilter } from '../lib/chapters'
import {
  MODES,
  SOURCES,
  TOTAL_OPTIONS,
  PAIRS_PER_ROUND,
  buildRounds,
  candidateWords,
  formatTime,
  meaningOf,
  newGame,
  readBest,
  roundTiles,
  saveBest,
  starsFor,
} from '../lib/matchGame'
import { MOTION } from '../lib/motion'
import { shuffle } from '../lib/srs'
import DeckTagFilterFields from './DeckTagFilterFields'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'

const WRONG_FLASH_MS = 650 // thẻ ghép sai rung + viền đỏ trong chốc lát rồi bỏ chọn
const NEXT_ROUND_MS = 500 // ghép xong cặp cuối của ván: chờ thẻ mờ hẳn rồi mới sang ván sau
const RETRY_MIN_PAIRS = 3 // "chơi lại các từ sai" mà chỉ sai 1–2 từ thì thêm vài từ khác cho đủ bàn
// Đọc đồng hồ — chỉ gọi trong xử lý sự kiện / hẹn giờ, không trong lúc vẽ.
const clock = () => Date.now()

/**
 * Trò "Ghép thẻ": chạm một thẻ rồi chạm thẻ ghép với nó (từ ↔ nghĩa). Đúng thì cả hai mờ dần và biến
 * mất; sai thì rung, tính 1 lỗi. Mỗi ván tối đa 6 cặp, chơi nối tiếp tới khi hết thẻ.
 *
 * Như Quiz / Chính tả: mỗi từ ghép xong ghi 1 lượt vào nhật ký ôn (source 'match') — tính vào mục tiêu
 * ngày và chuỗi ngày học, KHÔNG đổi lịch ôn ở tab Học. Ghép đúng ngay lần đầu = "Tốt", từng ghép sai =
 * "Quên"; kèm bộ đếm quiz_correct / quiz_wrong của từ.
 */
export default function MatchPanel({ onSelectTab }) {
  const { t } = useTranslation()
  const { decks, chapters, words, patchWordLocal, updateWord, logReview } = useData()
  const toast = useToast()
  const allTags = useAllTags(words)

  const [stage, setStage] = useState('setup') // setup | play | result
  const [deckFilter, setDeckFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState('all')
  const [source, setSource] = useState('random')
  const [mode, setMode] = useState('vi')
  const [total, setTotal] = useState(TOTAL_OPTIONS[0])

  // Ván đang chơi.
  const [rounds, setRounds] = useState([]) // [[word]]
  const [roundIndex, setRoundIndex] = useState(0)
  const [tiles, setTiles] = useState([])
  const [matched, setMatched] = useState(() => new Set()) // pairId đã ghép xong (trong ván này)
  const [selected, setSelected] = useState(null) // key của thẻ đang chọn
  const [wrongKeys, setWrongKeys] = useState(null) // [key, key] đang rung sau khi ghép sai
  const [errors, setErrors] = useState(0)
  const [missed, setMissed] = useState(() => new Map()) // wordId → { word, correct, chosen }
  const [announce, setAnnounce] = useState('')
  const [startedAt, setStartedAt] = useState(0)
  const [now, setNow] = useState(0)
  const [result, setResult] = useState(null) // { ms, errors, stars, best, newBest }
  const lastMatchAtRef = useRef(0) // để tính thời gian tìm ra mỗi cặp (dữ liệu lịch ôn thông minh)
  const candidatesRef = useRef([]) // các từ phù hợp của lần chọn gần nhất — dùng lại khi "chơi lại"
  const timersRef = useRef([])

  useEffect(() => () => timersRef.current.forEach(clearTimeout), [])
  // Đồng hồ: cập nhật mỗi giây khi đang chơi.
  useEffect(() => {
    if (stage !== 'play') return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [stage])

  const later = (fn, ms) => timersRef.current.push(setTimeout(fn, ms))

  if (words.length < 2) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <Header t={t} />
        <EmptyState
          icon="🧩"
          title={t('match:empty.title')}
          sub={t('match:empty.description')}
          actionLabel={t('match:empty.action')}
          onAction={() => onSelectTab?.('add')}
        />
      </div>
    )
  }

  // Từ phù hợp với lựa chọn hiện tại (chủ đề, nhãn, nguồn, kiểu ghép).
  function currentCandidates() {
    let pool = words
    const deckIds = deckIdsForFilter(deckFilter, decks)
    if (deckIds) pool = pool.filter((w) => deckIds.has(w.deck_id))
    if (tagFilter !== 'all') {
      pool = pool.filter((w) => (w.tags || []).some((tag) => tag.toLowerCase() === tagFilter.toLowerCase()))
    }
    return candidateWords(pool, { source, mode })
  }
  const available = stage === 'setup' ? currentCandidates().length : 0

  function begin(gameRounds) {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
    const start = Date.now()
    setRounds(gameRounds)
    setRoundIndex(0)
    setTiles(roundTiles(gameRounds[0], mode))
    setMatched(new Set())
    setSelected(null)
    setWrongKeys(null)
    setErrors(0)
    setMissed(new Map())
    setAnnounce('')
    setStartedAt(start)
    setNow(start)
    setResult(null)
    lastMatchAtRef.current = start
    setStage('play')
  }

  function start() {
    const candidates = currentCandidates()
    if (candidates.length < 2) {
      const key = mode === 'en' && source === 'random' ? 'match:toast.notEnoughEn' : 'match:toast.notEnough'
      toast(t(key, { count: candidates.length }), 'error')
      return
    }
    if (candidates.length < total) toast(t('match:toast.fewer', { count: candidates.length }), 'info')
    candidatesRef.current = candidates
    begin(newGame(candidates, total, mode))
  }

  function replay() {
    const fresh = new Map(words.map((w) => [w.id, w]))
    const candidates = candidatesRef.current.map((w) => fresh.get(w.id)).filter(Boolean)
    if (candidates.length < 2) {
      setStage('setup')
      return
    }
    begin(newGame(candidates, total, mode))
  }

  function replayMissed() {
    const fresh = new Map(words.map((w) => [w.id, w]))
    const targets = [...missed.keys()].map((id) => fresh.get(id)).filter((w) => w && meaningOf(w, mode))
    if (targets.length === 0) return
    // Sai ít quá thì thêm vài từ khác từ lần chọn trước cho bàn đủ để ghép.
    const ids = new Set(targets.map((w) => w.id))
    const extra = shuffle(candidatesRef.current.filter((w) => !ids.has(w.id) && fresh.has(w.id)))
      .slice(0, Math.max(0, RETRY_MIN_PAIRS - targets.length))
      .map((w) => fresh.get(w.id))
    begin(buildRounds(shuffle([...targets, ...extra]), mode))
  }

  function finish(finalErrors) {
    const ms = clock() - startedAt
    const best = readBest(mode, total)
    const newBest = saveBest(mode, total, ms)
    setResult({ ms, errors: finalErrors, stars: starsFor(finalErrors), best: newBest ? ms : best, newBest })
    setStage('result')
  }

  function bump(word, field) {
    const patch = { [field]: (word[field] || 0) + 1 }
    patchWordLocal(word.id, patch)
    updateWord(word.id, patch)
  }

  function onCorrect(pairId) {
    const word = rounds[roundIndex].find((w) => w.id === pairId)
    const nextMatched = new Set(matched).add(pairId)
    setMatched(nextMatched)
    setSelected(null)
    setAnnounce(t('match:play.announceCorrect', { word: word.word, meaning: meaningOf(word, mode) }))
    const miss = missed.get(pairId)
    const at = clock()
    logReview(pairId, miss ? 0 : 2, 'recognition', 'match', {
      answerMs: at - lastMatchAtRef.current,
      wrongAnswer: miss?.chosen,
    })
    lastMatchAtRef.current = at
    if (!miss) bump(word, 'quiz_correct')

    if (nextMatched.size < rounds[roundIndex].length) return
    if (roundIndex + 1 < rounds.length) {
      later(() => {
        const next = roundIndex + 1
        setRoundIndex(next)
        setTiles(roundTiles(rounds[next], mode))
        setMatched(new Set())
        lastMatchAtRef.current = Date.now()
      }, NEXT_ROUND_MS)
    } else later(() => finish(errors), NEXT_ROUND_MS)
  }

  function onWrong(wordTile, meaningTile) {
    setErrors((n) => n + 1)
    setSelected(null)
    setWrongKeys([wordTile.key, meaningTile.key])
    setAnnounce(t('match:play.announceWrong'))
    later(() => setWrongKeys(null), WRONG_FLASH_MS)
    if (!missed.has(wordTile.pairId)) {
      const word = rounds[roundIndex].find((w) => w.id === wordTile.pairId)
      setMissed(
        new Map(missed).set(word.id, { word: word.word, correct: meaningOf(word, mode), chosen: meaningTile.text }),
      )
      bump(word, 'quiz_wrong')
    }
  }

  function pick(tile) {
    if (matched.has(tile.pairId) || wrongKeys) return
    if (!selected) return setSelected(tile.key)
    if (selected === tile.key) return setSelected(null)
    const first = tiles.find((x) => x.key === selected)
    // Cùng loại (2 thẻ từ, hoặc 2 thẻ nghĩa): coi như đổi lựa chọn, không tính lỗi.
    if (first.side === tile.side) return setSelected(tile.key)
    const wordTile = first.side === 'word' ? first : tile
    const meaningTile = first.side === 'word' ? tile : first
    if (wordTile.pairId === meaningTile.pairId) onCorrect(wordTile.pairId)
    else onWrong(wordTile, meaningTile)
  }

  // ---------------- Màn chọn ----------------
  if (stage === 'setup') {
    const roundCount = Math.ceil(Math.min(total, Math.max(available, 0)) / PAIRS_PER_ROUND) || 1
    return (
      <div className="mx-auto w-full max-w-3xl">
        <Header t={t} />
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
          <ChoiceGroup
            id="match-source"
            label={t('match:setup.sourceLabel')}
            options={SOURCES.map((s) => [s, t(`match:setup.sources.${s}`)])}
            value={source}
            onChange={setSource}
          />
          <ChoiceGroup
            id="match-mode"
            label={t('match:setup.modeLabel')}
            options={MODES.map((m) => [m, t(`match:setup.modes.${m}`)])}
            value={mode}
            onChange={setMode}
          />
          <ChoiceGroup
            id="match-total"
            label={t('match:setup.totalLabel')}
            options={TOTAL_OPTIONS.map((n) => [n, t('match:setup.totalOption', { count: n })])}
            value={total}
            onChange={setTotal}
          />
          <p className="text-[13px] text-muted-foreground">
            {t('match:setup.available', { count: available })} · {t('match:setup.rounds', { count: roundCount })}
          </p>
          <Button size="lg" className="w-full" onClick={start}>
            {t('common:actions.start')}
          </Button>
        </Card>
      </div>
    )
  }

  // ---------------- Kết quả ----------------
  if (stage === 'result' && result) {
    const misses = [...missed.values()]
    return (
      <div className="mx-auto w-full max-w-3xl">
        <Header t={t} />
        <Card className={cn('items-center gap-2 py-8 text-center', MOTION.enter)}>
          <div className="text-sm text-muted-foreground">{t('match:result.title')}</div>
          <div className="flex gap-1" role="img" aria-label={t('match:result.stars', { count: result.stars })}>
            {[1, 2, 3].map((i) => (
              <Star
                key={i}
                aria-hidden="true"
                className={cn('size-9', i <= result.stars ? 'fill-current text-gold-text' : 'text-muted-foreground/40')}
              />
            ))}
          </div>
          <div className="font-serif text-3xl font-bold text-gold-text">
            {t('match:result.time', { time: formatTime(result.ms) })}
          </div>
          <div className="text-muted-foreground">{t('match:result.errors', { count: result.errors })}</div>
          <div className="text-sm">
            {result.newBest ? (
              <span className="font-semibold text-success-text">{t('match:result.newBest')}</span>
            ) : (
              result.best && t('match:result.best', { time: formatTime(result.best) })
            )}
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button size="lg" onClick={replay}>
              {t('match:result.again')}
            </Button>
            <Button size="lg" variant="outline" onClick={() => setStage('setup')}>
              {t('match:result.settings')}
            </Button>
          </div>
        </Card>
        {misses.length > 0 && (
          <Card className={cn('mt-4 gap-3', MOTION.enter)}>
            <h2 className="text-base font-semibold">{t('match:result.missedTitle', { count: misses.length })}</h2>
            <ul className="grid gap-2.5">
              {misses.map((m) => (
                <li key={m.word} className="rounded-lg border bg-secondary/40 px-3 py-2.5">
                  <div className="font-serif text-lg leading-tight font-semibold break-words">{m.word}</div>
                  <div className="mt-1.5 text-sm break-words text-success-text">
                    {t('match:result.correct', { meaning: m.correct })}
                  </div>
                  <div className="text-sm break-words text-muted-foreground">
                    {t('match:result.chosen', { meaning: m.chosen })}
                  </div>
                </li>
              ))}
            </ul>
            <Button variant="outline" size="lg" className="w-full" onClick={replayMissed}>
              {t('match:result.againMissed')}
            </Button>
          </Card>
        )}
      </div>
    )
  }

  // ---------------- Đang chơi ----------------
  const left = rounds[roundIndex].length - matched.size
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Header t={t} />
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
        {rounds.length > 1 && <span>{t('match:play.round', { current: roundIndex + 1, total: rounds.length })}</span>}
        <span>{t('match:play.left', { count: left })}</span>
        <span>{t('match:play.errors', { count: errors })}</span>
        <span className="ml-auto font-mono tabular-nums" aria-label={t('match:play.time')}>
          {formatTime(now - startedAt)}
        </span>
        <Button variant="ghost" size="sm" onClick={() => setStage('setup')}>
          {t('match:play.quit')}
        </Button>
      </div>
      <div
        role="group"
        aria-label={t('match:play.board')}
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4"
        key={roundIndex}
      >
        {tiles.map((tile) => {
          const done = matched.has(tile.pairId)
          const isSelected = selected === tile.key
          const isWrong = wrongKeys?.includes(tile.key)
          return (
            <button
              key={tile.key}
              type="button"
              disabled={done}
              aria-hidden={done || undefined}
              aria-pressed={isSelected}
              aria-label={t(tile.side === 'word' ? 'match:play.wordTile' : 'match:play.meaningTile', {
                text: tile.text,
              })}
              onClick={() => pick(tile)}
              className={cn(
                'flex min-h-16 items-center justify-center rounded-xl border-2 bg-card px-3 py-2.5 text-center leading-snug break-words transition-[opacity,transform,border-color,background-color] duration-300 motion-reduce:transition-none',
                tile.side === 'word' ? 'font-serif text-[17px] font-semibold' : 'text-[14px]',
                'hover:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                isSelected && 'border-primary bg-primary/10',
                isWrong && cn('border-destructive bg-destructive/10', MOTION.shake),
                done && 'pointer-events-none scale-95 opacity-0',
              )}
            >
              {tile.text}
            </button>
          )
        })}
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground">{t('match:play.hint')}</p>
      <div className="sr-only" role="status" aria-live="polite">
        {announce}
      </div>
    </div>
  )
}

function Header({ t }) {
  return <PageHeader title={t('match:title')} description={t('match:description')} />
}

// Nhóm nút chọn 1 (giống nút số câu ở Quiz).
function ChoiceGroup({ id, label, options, value, onChange }) {
  return (
    <Field>
      <span id={`${id}-label`} className="text-sm leading-none font-medium">
        {label}
      </span>
      <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`${id}-label`}>
        {options.map(([v, text]) => (
          <Button
            key={v}
            variant={value === v ? 'default' : 'outline'}
            className="min-w-0 flex-1 px-2 whitespace-normal"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
          >
            {text}
          </Button>
        ))}
      </div>
    </Field>
  )
}

import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { useData } from '../contexts/useData'
import { extractCandidates } from '../lib/extractWords'
import { MOTION } from '../lib/motion'

/**
 * Dán một đoạn tiếng Anh (bài báo, email, phụ đề…) rồi chạm chọn những từ muốn học.
 *
 * Mỗi từ được chọn mang theo CÂU chứa nó làm ví dụ — ngữ cảnh người học vừa gặp thật, quý hơn câu
 * ví dụ lấy từ từ điển. Nghĩa tiếng Việt vẫn phải tự gõ (không có từ điển Anh–Việt miễn phí nào
 * đủ tin cậy để điền sẵn), nên các từ đã chọn được xếp thành hàng chờ: lưu xong từ này thì form
 * tự nạp từ tiếp theo.
 */
export default function PasteTextPanel({ onStart, initialText = '' }) {
  const { t } = useTranslation()
  const { words } = useData()
  const [text, setText] = useState(initialText)
  const [picked, setPicked] = useState(() => new Set())

  const known = useMemo(() => new Set(words.map((w) => w.word.trim().toLowerCase())), [words])
  const candidates = useMemo(() => extractCandidates(text, { known }), [text, known])

  function toggle(word) {
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(word)) next.delete(word)
      else next.add(word)
      return next
    })
  }

  const chosen = candidates.filter((c) => picked.has(c.word))

  return (
    <Card className="max-w-[720px] gap-4">
      <Field>
        <Label htmlFor="paste-text">{t('words:paste.label')}</Label>
        <Textarea
          id="paste-text"
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('words:paste.placeholder')}
        />
      </Field>

      {text.trim() !== '' && candidates.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('words:paste.nothingNew')}</p>
      )}

      {candidates.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground">{t('words:paste.hint', { count: candidates.length })}</p>
          <div className={cn('flex flex-wrap gap-2', MOTION.enter)}>
            {candidates.map((c) => {
              const on = picked.has(c.word)
              return (
                <Button
                  key={c.word}
                  type="button"
                  variant={on ? 'default' : 'outline'}
                  size="sm"
                  aria-pressed={on}
                  onClick={() => toggle(c.word)}
                >
                  {c.word}
                </Button>
              )
            })}
          </div>
          <Button size="lg" className="w-full" disabled={chosen.length === 0} onClick={() => onStart(chosen)}>
            {chosen.length === 0 ? t('words:paste.startNone') : t('words:paste.start', { count: chosen.length })}
          </Button>
        </>
      )}
    </Card>
  )
}

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { MOTION } from '../lib/motion'
import { useData } from '../contexts/useData'
import { useToast } from '../contexts/useToast'
import { STARTER_SETS, starterRows } from '../lib/starterSets'

const STEPS = [
  { tab: 'decks', titleKey: 'shell:onboarding.steps.decks.title', subKey: 'shell:onboarding.steps.decks.sub' },
  { tab: 'add', titleKey: 'shell:onboarding.steps.add.title', subKey: 'shell:onboarding.steps.add.sub' },
  { tab: 'study', titleKey: 'shell:onboarding.steps.study.title', subKey: 'shell:onboarding.steps.study.sub' },
]

export default function OnboardingCard({ onNavigate }) {
  const { t } = useTranslation()
  const { createDeck, bulkAddWords } = useData()
  const toast = useToast()
  const [adding, setAdding] = useState(null) // id bộ đang thêm — khoá nút để không bấm 2 lần

  // Bấm 1 cái là có từ để học: tạo chủ đề theo tên bộ rồi thêm cả bộ vào đó, sau đó sang thẳng
  // màn Học. bulkAddWords đã tự bỏ qua từ trùng nên bấm nhầm 2 lần cũng không nhân đôi dữ liệu.
  async function applyStarterSet(set) {
    if (adding) return
    setAdding(set.id)
    try {
      const deck = await createDeck(t(set.deckNameKey))
      const { imported } = await bulkAddWords(starterRows(set), deck?.id)
      if (imported > 0) {
        toast(t('shell:onboarding.starter.added', { count: imported }), 'success')
        onNavigate('study')
      }
    } finally {
      setAdding(null)
    }
  }

  return (
    <Card className="mx-auto mt-6 max-w-[520px] gap-0 px-7 py-9 text-center max-[400px]:px-4">
      <div className="mb-2.5 text-4xl">👋</div>
      {/* h1 (không phải h2) — màn hình này thay thế hoàn toàn nội dung của tab, không có h1
          nào khác đứng trước nó trong <main>, nên chính nó phải là tiêu đề cấp 1 của trang. */}
      <h1 className="mb-2 font-serif text-2xl font-semibold">{t('shell:onboarding.title')}</h1>
      <p className="mb-6 text-sm text-muted-foreground">{t('shell:onboarding.intro')}</p>
      <div className={cn('flex flex-col gap-2.5 text-left', MOTION.stagger)}>
        {STEPS.map((step, i) => (
          <Button
            key={step.tab}
            variant="outline"
            // Nút 2 dòng chữ: bỏ chiều cao cố định + cho xuống dòng để không tràn ngang ở 360px.
            className="h-auto w-full justify-start gap-3.5 rounded-xl px-4 py-3.5 text-left whitespace-normal"
            onClick={() => onNavigate(step.tab)}
          >
            <Badge className="size-7 p-0 text-[13px] font-extrabold">{i + 1}</Badge>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{t(step.titleKey)}</span>
              <span className="text-[13px] font-normal text-muted-foreground">{t(step.subKey)}</span>
            </span>
            <ArrowRight className="text-muted-foreground" aria-hidden="true" />
          </Button>
        ))}
      </div>

      {/* Lối tắt cho người chưa có từ nào: tự gõ đủ từ + nghĩa qua form 6 ô mới học thử được một
          thẻ là quá nhiều việc cho 10 giây đầu tiên. */}
      <div className="mt-7 border-t pt-6">
        <p className="mb-3 text-sm text-muted-foreground">{t('shell:onboarding.starter.intro')}</p>
        <div className="flex flex-wrap justify-center gap-2.5">
          {STARTER_SETS.map((set) => (
            <Button
              key={set.id}
              variant="secondary"
              className="h-auto py-2.5 whitespace-normal"
              disabled={adding !== null}
              onClick={() => applyStarterSet(set)}
            >
              {adding === set.id ? t('words:bulk.saving') : t(set.deckNameKey)}
              <span className="text-muted-foreground">({set.words.length})</span>
            </Button>
          ))}
        </div>
      </div>
    </Card>
  )
}

import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { COMMON_POS, POS_CODES } from '../lib/partsOfSpeech'

// Chọn từ loại cho 1 từ: mỗi loại là 1 nút bật/tắt (chọn được nhiều loại). Mặc định chỉ hiện 8 loại
// chính; các loại còn lại sau nút "Loại khác" — tự mở sẵn khi từ đang sửa đã có loại nằm trong đó.
export default function PosPicker({ value, onChange }) {
  const { t } = useTranslation()
  const labelId = useId()
  const hasRare = value.some((code) => !COMMON_POS.includes(code))
  const [showAll, setShowAll] = useState(false)
  const expanded = showAll || hasRare
  const visible = expanded ? POS_CODES : COMMON_POS

  function toggle(code) {
    onChange(value.includes(code) ? value.filter((c) => c !== code) : [...value, code])
  }

  return (
    <Field>
      <span id={labelId} className="text-sm leading-none font-medium text-foreground">
        {t('words:pos.label')}
        <span className="ml-1.5 font-normal text-muted-foreground">· {t('words:pos.hint')}</span>
      </span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={labelId}>
        {visible.map((code) => {
          const on = value.includes(code)
          return (
            <Button
              key={code}
              variant={on ? 'default' : 'outline'}
              size="sm"
              className="rounded-full"
              aria-pressed={on}
              onClick={() => toggle(code)}
            >
              {t(`words:pos.${code}`)}
            </Button>
          )
        })}
        {!hasRare && (
          <Button
            variant="ghost"
            size="sm"
            className="rounded-full text-muted-foreground"
            aria-expanded={expanded}
            onClick={() => setShowAll((v) => !v)}
          >
            {expanded ? t('words:pos.less') : `+ ${t('words:pos.more')}`}
          </Button>
        )}
      </div>
    </Field>
  )
}

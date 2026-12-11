import { useTranslation } from 'react-i18next'
import { Field } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import DeckFilterOptions from './DeckFilterOptions'

// Cặp ô chọn lọc theo chủ đề + nhãn — dùng chung giữa màn hình thiết lập Quiz, Chính tả và IPA.
// Trả về các <Field> rời (không bọc) để nơi dùng tự xếp chúng trong lưới form của mình.
export default function DeckTagFilterFields({
  decks,
  chapters,
  deckValue,
  onDeckChange,
  allTags,
  tagValue,
  onTagChange,
}) {
  const { t } = useTranslation()
  return (
    <>
      <Field>
        <Label htmlFor="dtf-deck-select">{t('filters:topic')}</Label>
        <NativeSelect id="dtf-deck-select" value={deckValue} onChange={(e) => onDeckChange(e.target.value)}>
          <NativeSelectOption value="all">{t('filters:allTopics')}</NativeSelectOption>
          <DeckFilterOptions decks={decks} chapters={chapters} />
        </NativeSelect>
      </Field>
      {allTags.length > 0 && (
        <Field>
          <Label htmlFor="dtf-tag-select">{t('filters:tag')}</Label>
          <NativeSelect id="dtf-tag-select" value={tagValue} onChange={(e) => onTagChange(e.target.value)}>
            <NativeSelectOption value="all">{t('filters:allTags')}</NativeSelectOption>
            {allTags.map((tag) => (
              <NativeSelectOption key={tag} value={tag}>
                {tag}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      )}
    </>
  )
}

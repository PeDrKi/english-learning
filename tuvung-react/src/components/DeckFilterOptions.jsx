import { useTranslation } from 'react-i18next'
import { NativeSelectOptGroup, NativeSelectOption } from '@/components/ui/native-select'
import { chapterFilterValue, groupDecksByChapter } from '../lib/chapters'

// Các <option> của ô lọc theo chủ đề, dùng chung giữa Học, Quiz, Chính tả, IPA, Từ vựng, Mẫu câu.
// Chưa có chương nào → danh sách phẳng như cũ. Có chương → mỗi chương một nhóm, đứng đầu là
// lựa chọn "Cả chương" (giá trị 'chapter:<id>', xem lib/chapters.js), sau đó từng bài trong chương.
// Ô "Tất cả" (value 'all') do nơi dùng tự đặt vì mỗi màn có nhãn riêng.
export default function DeckFilterOptions({ decks, chapters = [] }) {
  const { t } = useTranslation()
  if (chapters.length === 0) {
    return decks.map((d) => (
      <NativeSelectOption key={d.id} value={d.id}>
        {d.name}
      </NativeSelectOption>
    ))
  }
  return groupDecksByChapter(decks, chapters).map(({ chapter, decks: list }) => (
    <NativeSelectOptGroup key={chapter?.id ?? 'none'} label={chapter ? chapter.name : t('filters:noChapter')}>
      {chapter && (
        <NativeSelectOption value={chapterFilterValue(chapter.id)}>
          {t('filters:wholeChapter', { name: chapter.name })}
        </NativeSelectOption>
      )}
      {list.map((d) => (
        <NativeSelectOption key={d.id} value={d.id}>
          {d.name}
        </NativeSelectOption>
      ))}
    </NativeSelectOptGroup>
  ))
}

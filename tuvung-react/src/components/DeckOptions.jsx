import { useTranslation } from 'react-i18next'
import { groupDecksByChapter } from '../lib/chapters'

// <option>/<optgroup> dùng chung cho các dropdown chọn chủ đề (AddWordPanel, BulkAddPanel) —
// tách riêng "Cá nhân" và từng nhóm, để người thêm từ biết rõ mình đang thêm vào đâu.
// Chủ đề nằm trong chương thì ghi kèm tên chương ("Chương 1 · Bài 3") và xếp theo chương, vì
// sách thường đặt tên bài trùng nhau giữa các chương.
export default function DeckOptions({ decks, chapters = [], groups }) {
  const { t } = useTranslation()
  const groupNameById = new Map(groups.map((g) => [g.id, g.name]))
  const ordered = (list) =>
    groupDecksByChapter(list, chapters).flatMap(({ chapter, decks: inChapter }) =>
      inChapter.map((d) => ({ id: d.id, label: chapter ? `${chapter.name} · ${d.name}` : d.name })),
    )
  // Chủ đề cộng đồng đã lưu (followed) chỉ để học — không cho chọn làm nơi thêm từ/câu/collocation.
  const personalDecks = ordered(decks.filter((d) => !d.group_id && !d.followed))
  const decksByGroup = new Map()
  decks.forEach((d) => {
    if (!d.group_id || d.followed) return
    if (!decksByGroup.has(d.group_id)) decksByGroup.set(d.group_id, [])
    decksByGroup.get(d.group_id).push(d)
  })

  return (
    <>
      <option value="">{t('filters:uncategorized')}</option>
      {personalDecks.length > 0 && (
        <optgroup label={t('filters:personal')}>
          {personalDecks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </optgroup>
      )}
      {[...decksByGroup.entries()].map(([groupId, groupDecks]) => (
        <optgroup key={groupId} label={t('filters:groupNamed', { name: groupNameById.get(groupId) || '…' })}>
          {ordered(groupDecks).map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  )
}

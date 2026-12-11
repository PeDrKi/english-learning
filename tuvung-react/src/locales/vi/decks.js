// Tab "Chủ đề".
export default {
  title: 'Chủ đề',
  description: 'Gom từ vựng vào chủ đề con, nhiều chủ đề con gom thành chủ đề',
  // Tên hiển thị cho từ không thuộc chủ đề nào (DataContext.deckName).
  uncategorized: 'Chưa phân loại',
  create: {
    label: 'Tên chủ đề con mới',
    placeholder: 'Chủ đề con mới, VD: Bài 1',
    busy: 'Tạo — đang xử lý',
  },
  empty: {
    title: 'Chưa có chủ đề con nào',
    sub: 'Tạo chủ đề con để nhóm từ vựng, ví dụ: Bài 1, Du lịch. Nhiều chủ đề con gom lại thành một chủ đề.',
  },
  row: {
    groupTag: 'Nhóm: {{name}}',
    wordCount_other: '{{count}} từ',
    rename: 'Sửa',
    renameLabel: 'Sửa chủ đề con {{name}}',
    deleteLabel: 'Xoá chủ đề con {{name}}',
  },
  shared: {
    title: 'Chủ đề con dùng chung của nhóm',
    description: 'Chỉ trưởng nhóm mới sửa/xoá được — tạo chủ đề con mới cho nhóm ở tab "Nhóm".',
  },
  confirmDelete: {
    title: 'Xoá chủ đề con "{{name}}"?',
    textWithWords_other: '{{count}} từ đang thuộc chủ đề con này sẽ chuyển về "Chưa phân loại" — các từ không bị xoá.',
    textEmpty: 'Chủ đề con này chưa có từ nào.',
  },
  rename: {
    title: 'Sửa chủ đề con',
    name: 'Tên chủ đề con',
  },
  // Hai cấp: "Chủ đề" (bảng chapters) gom nhiều "chủ đề con" (bảng decks), VD chủ đề "Chương 1"
  // gồm các chủ đề con "Bài 1" … "Bài 10". Trong code vẫn gọi là chapter/deck.
  chapter: {
    new: 'Chủ đề mới',
    createTitle: 'Tạo chủ đề mới',
    renameTitle: 'Đổi tên chủ đề',
    name: 'Tên chủ đề',
    namePlaceholder: 'Ví dụ: Unit 1, Du lịch',
    hint: 'Chủ đề gom nhiều chủ đề con lại, ví dụ chủ đề "Unit 1" gồm Bài 1 đến Bài 10. Ở Học, Quiz, Chính tả chọn "Cả chủ đề" để học tất cả một lượt.',
    none: 'Chưa thuộc chủ đề nào',
    // Bản ngắn cho ô chọn cạnh nút Tạo (màn điện thoại hẹp).
    noneShort: 'Không chủ đề',
    field: 'Chủ đề',
    newOption: '+ Tạo chủ đề mới…',
    newName: 'Tên chủ đề mới',
    deckCount_other: '{{count}} chủ đề con',
    renameLabel: 'Đổi tên chủ đề {{name}}',
    deleteLabel: 'Xoá chủ đề {{name}}',
    empty: 'Chưa có chủ đề con nào. Bấm nút Sửa ở một chủ đề con để xếp vào đây.',
    confirmDeleteTitle: 'Xoá chủ đề "{{name}}"?',
    confirmDeleteText_other:
      '{{count}} chủ đề con bên trong sẽ về "Chưa thuộc chủ đề nào". Không chủ đề con hay từ nào bị xoá.',
    confirmDeleteEmpty: 'Chủ đề này chưa có chủ đề con nào.',
  },
}

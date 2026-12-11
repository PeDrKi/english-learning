// Thẻ "Sao lưu & khôi phục" + thông báo lỗi đọc file (src/lib/importExport.js).
// Tên cột CSV (word, meaning, …) là DỮ LIỆU — giống nhau ở mọi ngôn ngữ, không dịch.
export default {
  title: 'Sao lưu & khôi phục',
  description:
    'Tải toàn bộ từ vựng về máy để phòng khi mất dữ liệu, hoặc nhập nhanh nhiều từ cùng lúc từ file CSV/JSON. File JSON có kèm cả collocation.',
  actions: {
    exportJson: 'Xuất JSON',
    exportCsv: 'Xuất CSV',
    import: 'Nhập từ file',
    importing: 'Đang nhập…',
  },
  csvHint:
    'File CSV cần các cột: <code>word, meaning, meaning_en, example, ipa, audio_url, deck, tags, pos</code> (chỉ <code>word</code> và <code>meaning</code> là bắt buộc; <code>tags</code> phân cách nhiều nhãn bằng dấu <code>;</code>; <code>pos</code> là từ loại, ví dụ <code>noun; verb</code> hoặc <code>danh từ; động từ</code>). Từ trùng tên với từ đã có sẽ tự bị bỏ qua.',
  toast: {
    nothingToExport: 'Chưa có từ nào để xuất.',
    importedCollocations: 'Đã nhập $t(backup:count.collocations, {"count": {{imported}} }).',
    importedCollocationsWithSkipped:
      'Đã nhập $t(backup:count.collocations, {"count": {{imported}} }), bỏ qua $t(backup:count.skippedRows, {"count": {{skipped}} }).',
    exportedJson: 'Đã tải file sao lưu JSON.',
    exportedCsv: 'Đã tải file CSV.',
    emptyFile: 'File không có dữ liệu từ vựng.',
    // 4 biến thể của câu báo kết quả nhập — mỗi câu hoàn chỉnh 1 khoá; các cụm có số đếm lấy từ
    // `count.*` bên dưới (lồng $t) để tiếng Anh chia số ít/nhiều đúng cho từng con số.
    imported: 'Đã nhập $t(backup:count.words, {"count": {{imported}} }).',
    importedWithDecks:
      'Đã nhập $t(backup:count.words, {"count": {{imported}} }), tạo $t(backup:count.newDecks, {"count": {{decks}} }).',
    importedWithSkipped:
      'Đã nhập $t(backup:count.words, {"count": {{imported}} }), bỏ qua $t(backup:count.skippedRows, {"count": {{skipped}} }).',
    importedWithDecksAndSkipped:
      'Đã nhập $t(backup:count.words, {"count": {{imported}} }), tạo $t(backup:count.newDecks, {"count": {{decks}} }), bỏ qua $t(backup:count.skippedRows, {"count": {{skipped}} }).',
  },
  count: {
    collocations_other: '{{count}} collocation',
    words_other: '{{count}} từ',
    newDecks_other: '{{count}} chủ đề con mới',
    skippedRows_other: '{{count}} dòng trùng/thiếu dữ liệu',
  },
  errors: {
    unreadable: 'Không đọc được file.',
    invalidFormat: 'File không đúng định dạng.',
    tooLarge: 'File quá lớn (tối đa {{mb}} MB).',
  },
}

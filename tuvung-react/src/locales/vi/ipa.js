// Tab "IPA" — bảng ký hiệu, xem từ kèm phiên âm, luyện trắc nghiệm.
export default {
  header: {
    title: 'IPA',
    description: 'Bảng ký hiệu, xem từ kèm phiên âm và luyện trắc nghiệm IPA',
  },
  views: {
    label: 'Chọn mục trong tab IPA',
    reference: 'Bảng IPA',
    browse: 'Xem từ',
    quiz: 'Luyện tập',
  },
  reference: {
    intro:
      'Bấm vào 1 ô để nghe từ ví dụ chứa âm đó — trình duyệt không đọc trực tiếp được ký hiệu ngữ âm, nên từ ví dụ là cách phát âm mẫu gần đúng nhất cho mỗi âm.',
    vowels: 'Nguyên âm',
    consonants: 'Phụ âm',
    kinds: {
      monophthong: 'Nguyên âm đơn',
      diphthong: 'Nguyên âm đôi',
    },
    speakSymbol: 'Nghe ví dụ cho âm {{symbol}}: {{example}}',
  },
  addWord: '+ Thêm từ',
  browse: {
    empty: {
      title: 'Chưa có từ nào có sẵn IPA',
      sub: 'Tra cứu tự động lúc "Thêm từ" sẽ tự điền IPA — thêm vài từ rồi quay lại đây.',
    },
    noMatch: 'Bộ lọc này chưa có từ nào.',
    speakWord: 'Nghe phát âm {{word}}',
    previous: '‹ Trước',
    previousLabel: 'Trang trước',
    next: 'Sau ›',
    nextLabel: 'Trang sau',
    pageInfo_other: 'Trang {{page}}/{{pageCount}} · {{count}} từ',
  },
  quiz: {
    empty: {
      title: 'Cần ít nhất 4 từ có sẵn IPA để luyện tập',
      sub: 'Tra cứu tự động lúc "Thêm từ" sẽ tự điền IPA — thêm vài từ nữa nhé.',
    },
    notEnoughWords: 'Bộ lọc này chưa đủ 4 từ có IPA để luyện tập.',
    directionLabel: 'Chiều luyện tập',
    directions: {
      mixed: 'Cả 2 chiều',
      wordToIpa: 'Từ → IPA',
      ipaToWord: 'IPA → Từ',
    },
    speak: 'Nghe phát âm',
    speakCorrect: 'Nghe từ đúng',
    countLabel: 'Số câu hỏi',
    countOption_other: '{{count}} câu',
    progress: 'Câu {{current}} / {{total}}',
    optionsLabel: 'Các lựa chọn trả lời',
    correctSuffix: ' — đáp án đúng',
    wrongSuffix: ' — bạn đã chọn, không đúng',
    liveCorrect: 'Chính xác!',
    liveWrong: 'Chưa đúng. Đáp án đúng là: {{answer}}',
    next: 'Câu tiếp →',
    seeResult: 'Xem kết quả',
    shortcuts: 'Phím tắt: <kbd>1</kbd>–<kbd>4</kbd> chọn đáp án · <kbd>Enter</kbd> câu tiếp',
    result: {
      title: 'Kết quả',
      accuracy: '{{percent}}% chính xác',
      retry: 'Làm lại',
    },
  },
}

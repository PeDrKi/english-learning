// Màn Quiz (trắc nghiệm nghĩa của từ). `resultMessage` là câu khích lệ ở màn kết quả, dùng chung
// cho Quiz, Chính tả, IPA và Các thì (xem src/lib/resultMessage.js).
export default {
  header: {
    title: 'Quiz',
    description: 'Kiểm tra nghĩa từ bằng trắc nghiệm',
  },
  empty: {
    title: 'Cần ít nhất 4 từ để làm quiz',
    description: 'Thêm vài từ nữa nhé.',
    action: '+ Thêm từ',
  },
  setup: {
    countLabel: 'Số câu hỏi',
    countOption_other: '{{count}} câu',
  },
  toast: {
    notEnoughWords: 'Bộ lọc này chưa đủ 4 từ để làm quiz.',
  },
  question: {
    progress: 'Câu {{current}} / {{total}}',
    optionCorrect: ' — đáp án đúng',
    optionWrong: ' — bạn đã chọn, không đúng',
    announceCorrect: 'Chính xác!',
    announceWrong: 'Chưa đúng. Đáp án đúng là: {{answer}}',
    next: 'Câu tiếp →',
    seeResult: 'Xem kết quả',
    shortcuts: 'Phím tắt: <kbd>1</kbd>–<kbd>4</kbd> chọn đáp án · <kbd>Enter</kbd> câu tiếp',
  },
  result: {
    title: 'Kết quả',
    accuracy: '{{pct}}% chính xác',
    retry: 'Làm lại',
    missedTitle_other: '{{count}} từ cần xem lại',
    correctAnswer: 'Đáp án đúng: {{answer}}',
    yourAnswer: 'Bạn đã chọn: {{answer}}',
    retryMissed_other: 'Làm lại {{count}} từ này',
  },
  resultMessage: {
    perfect: 'Xuất sắc — trọn vẹn không sai câu nào! 🎉',
    great: 'Rất tốt! Chỉ còn vài chỗ nhỏ cần luyện thêm.',
    good: 'Ổn đấy — luyện lại vài lần nữa để nhớ chắc hơn nhé.',
    keepGoing: 'Chưa quen lắm cũng không sao — luyện lại là cách tốt nhất để nhớ lâu hơn.',
  },
}

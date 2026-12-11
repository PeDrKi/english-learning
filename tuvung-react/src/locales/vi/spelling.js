// Màn Chính tả (đọc nghĩa / nghe phát âm rồi gõ lại từ tiếng Anh).
export default {
  header: {
    title: 'Chính tả',
    description: 'Nghe hoặc đọc nghĩa rồi gõ lại từ tiếng Anh',
  },
  empty: {
    title: 'Chưa có từ nào',
    description: 'Thêm vài từ để luyện chính tả nhé.',
    action: '+ Thêm từ',
  },
  setup: {
    countLabel: 'Số từ luyện',
    countOption_other: '{{count}} từ',
  },
  toast: {
    noWords: 'Bộ lọc này chưa có từ nào.',
  },
  question: {
    progress: 'Từ {{current}} / {{total}}',
    listen: 'Nghe phát âm',
    placeholder: 'Gõ từ tiếng Anh…',
    check: 'Kiểm tra',
    next: 'Từ tiếp →',
    seeResult: 'Xem kết quả',
    correct: '✓ Chính xác!',
    wrong: '✗ Đáp án đúng: <b>{{answer}}</b>',
  },
  result: {
    title: 'Kết quả',
    accuracy: '{{pct}}% viết đúng',
    retry: 'Luyện lại',
  },
}

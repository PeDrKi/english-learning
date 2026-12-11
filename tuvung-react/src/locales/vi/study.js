// Tab Học: tiêu đề, thanh mục tiêu hôm nay, flashcard, mức chấm, màn hoàn thành phiên, chuỗi ngày.
export default {
  header: {
    title: 'Học từ',
    subtitle: 'Ôn tập theo trí nhớ ngắt quãng',
    sessionSubtitle_other: 'Phiên ngắn · còn {{count}} thẻ, khoảng {{minutes}} phút',
    settings: 'Cài đặt học',
  },
  leech: {
    text_other:
      'Bạn đã quên từ này {{count}} lần. Thường là do tấm thẻ chứ không phải trí nhớ — thử viết nghĩa ngắn hơn, hoặc thêm một câu ví dụ gắn với tình huống của bạn.',
    edit: 'Sửa thẻ này',
  },
  loading: {
    title: 'Đang tải từ vựng của bạn…',
    sub_other: 'Đã tải {{count}} từ. Thẻ học sẽ hiện ngay khi có đủ dữ liệu để chọn đúng từ đến hạn.',
  },
  empty: {
    noWordsTitle: 'Chưa có từ nào',
    noWordsText: 'Thêm vài từ để bắt đầu học nhé.',
    addWord: '+ Thêm từ',
    enoughTitle: 'Hôm nay đủ rồi!',
    enoughText_other: '{{count}} thẻ còn lại được để dành cho các ngày sau — không cần học dồn.',
    studyAnyway: 'Vẫn muốn học thêm',
    doneTitle: 'Đã học hết lượt hôm nay!',
    doneText: 'Quay lại sau hoặc chọn chủ đề khác để ôn thêm.',
  },
  today: {
    progress: '🎯 Hôm nay · {{done}}/{{goal}}',
    progressReached: '🎯 Đạt mục tiêu hôm nay · {{done}}/{{goal}}',
    goalLabel: 'Mục tiêu hôm nay',
    goalValueText: '{{done}} trên {{goal}} lượt ôn',
    streak_other: '🔥 {{count}} ngày',
    streakHint: 'Chuỗi ngày học liên tục (lỡ 1 ngày mỗi tuần không làm đứt chuỗi)',
  },
  direction: {
    label: 'Chiều học',
    all: 'Cả 2 chiều',
    recognition: 'Anh → Việt',
    production: 'Việt → Anh',
  },
  limits: {
    newToday: '🌱 {{introduced}}/{{limit}} từ mới',
    newTodayHint: 'Số từ mới đưa vào học hôm nay',
    reviewCards_other: '{{count}} thẻ ôn lại',
    newWords_other: '{{count}} từ mới',
    deferredReviews:
      'Để dành cho các ngày sau: $t(study:limits.reviewCards, {"count": {{reviews}} }) (đã đủ giới hạn hôm nay — chỉnh ở ⚙️).',
    deferredNew:
      'Để dành cho các ngày sau: $t(study:limits.newWords, {"count": {{news}} }) (đã đủ giới hạn hôm nay — chỉnh ở ⚙️).',
    deferredBoth:
      'Để dành cho các ngày sau: $t(study:limits.reviewCards, {"count": {{reviews}} }) và $t(study:limits.newWords, {"count": {{news}} }) (đã đủ giới hạn hôm nay — chỉnh ở ⚙️).',
  },
  session: {
    progressLabel: 'Tiến độ phiên học',
    progressValueText: '{{done}} trên {{total}} thẻ',
    position: 'Thẻ {{current}}/{{total}}',
    requeued: 'ôn lại thẻ vừa quên',
    goal: '🎯 {{done}}/{{goal}} hôm nay',
    goalReached: '🎯 Đạt mục tiêu ngày',
  },
  card: {
    flagAria: 'Đánh dấu "{{word}}" là khó nhớ',
    unflagAria: 'Bỏ đánh dấu "{{word}}" là khó nhớ',
    flag: 'Đánh dấu khó nhớ',
    unflag: 'Bỏ đánh dấu khó nhớ',
    speak: 'Phát âm từ {{word}}',
    hintRecognition: 'Chạm để xem nghĩa',
    hintProduction: 'Nhớ lại từ tiếng Anh, rồi chạm để xem đáp án',
    ariaFlipped:
      'Đã lật thẻ, đang xem đáp án — bấm hoặc phím Cách/Enter để lật lại, vuốt trái/phải hoặc phím mũi tên để chấm Quên/Tốt',
    ariaRecognition: 'Bấm hoặc phím Cách/Enter để xem nghĩa',
    ariaProduction: 'Nhớ lại từ tiếng Anh, rồi bấm hoặc phím Cách/Enter để xem đáp án',
    swipeAgain: '✗ QUÊN',
    swipeGood: '✓ TỐT',
    reveal: 'Xem đáp án',
    shortcuts:
      'Phím tắt: <kbd>Space</kbd> lật thẻ · <kbd>1</kbd>–<kbd>4</kbd> chấm điểm · <kbd>?</kbd> tất cả phím tắt',
    swipeHint: '← Vuốt trái: Quên  ·  Vuốt phải: Tốt →',
  },
  grades: {
    again: 'Quên',
    hard: 'Khó',
    good: 'Tốt',
    easy: 'Dễ',
  },
  // Khoảng thời gian tới lần ôn kế tiếp, hiện dưới nhãn mức chấm.
  interval: {
    minutes_other: '{{count}} phút',
    hours_other: '{{count}} giờ',
    days_other: '{{count}} ngày',
    months_other: '{{count}} tháng',
  },
  minutesPrompt: {
    title: 'Mỗi ngày bạn có mấy phút?',
    body: 'App sẽ tự đặt số từ mới vừa với thời gian đó, để vài tuần sau thẻ ôn không dồn quá sức. Đổi lại được trong Cài đặt học.',
    option_other: '{{count}} phút',
    later: 'Để sau',
    done_other: 'Đã đặt cho {{minutes}} phút mỗi ngày: {{count}} từ mới mỗi ngày.',
  },
  reminderPrompt: {
    title: 'Mai nhắc bạn ôn tiếp nhé?',
    body: 'Máy này sẽ báo lúc {{hour}}:00, chỉ vào hôm bạn chưa học mà có thẻ đến hạn. Đổi giờ hoặc tắt trong Cài đặt học.',
    accept: 'Bật nhắc lúc {{hour}}:00',
    decline: 'Không, cảm ơn',
  },
  complete: {
    title: 'Hoàn thành phiên học!',
    reviewed_other: 'Đã ôn {{count}} lượt',
    messageGreat: 'Nhớ tốt lắm — giữ vững phong độ này nhé!',
    messageSteady: 'Tiến bộ đều đấy! Những từ còn "Quên"/"Khó" sẽ sớm quay lại để ôn thêm.',
    messageEncourage:
      'Không sao cả — những từ vừa "Quên" sẽ quay lại sớm hơn để bạn ôn thêm, đó chính là cách trí nhớ dài hạn hoạt động.',
    goalReached: '🎯 Đã đạt mục tiêu hôm nay ({{done}}/{{goal}} lượt)',
    goalRemaining_other: '🎯 Hôm nay: {{done}}/{{goal}} lượt — còn {{count}} lượt nữa là đạt mục tiêu',
    streak_other: '🔥 {{count}} ngày liên tục',
    continue_other: 'Học thêm {{count}} thẻ (khoảng {{minutes}} phút)',
    viewStats: 'Xem thống kê →',
    remainingToday_other: 'Còn {{count}} thẻ hôm nay — học tiếp lúc nào rảnh cũng được.',
  },
  // Câu mô tả + ăn mừng chuỗi ngày (lib/streak.js — hiện ở tab Thống kê).
  streak: {
    messageNone: 'Học hôm nay để bắt đầu một chuỗi mới nhé!',
    messageFirstDay: 'Ngày đầu tiên! Quay lại ngày mai để nối chuỗi nhé.',
    messageBuilding: 'Đang lên đà rồi đấy!',
    messageSteady: 'Giữ vững phong độ nhé!',
    messageWeek: 'Một tuần đều đặn — rất đáng nể!',
    messageMonth: 'Cả tháng kiên trì — quá tuyệt vời!',
    messageHabit: 'Một thói quen thực thụ rồi — nể phục!',
    milestone: '🔥 Bạn đã vượt mốc {{days}} ngày học liên tục — thật đáng nể!',
  },
}

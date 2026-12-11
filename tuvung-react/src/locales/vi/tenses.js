// Tab "12 Thì" — khung giao diện + nội dung bài học (tên thì, cách dùng) tra theo id trong lib/tenses.js.
export default {
  header: {
    title: '12 Thì',
    description: 'Công thức, cách dùng, dấu hiệu nhận biết — ví dụ lấy từ chính bộ từ vựng của bạn',
  },
  views: {
    label: 'Chọn mục trong tab 12 Thì',
    list: 'Bảng 12 thì',
    quiz: 'Luyện tập',
  },
  groups: {
    all: 'Cả 12 thì',
    present: 'Hiện tại',
    past: 'Quá khứ',
    future: 'Tương lai',
  },
  forms: {
    aff: 'Khẳng định',
    neg: 'Phủ định',
    q: 'Nghi vấn',
  },
  card: {
    usage: 'Cách dùng',
    signals: 'Dấu hiệu nhận biết',
    exampleLabel: 'Ví dụ (dùng từ "{{word}}" trong bộ từ vựng của bạn)',
    shuffleWord: 'Từ khác',
    shuffleWordLabel: 'Đổi sang từ ví dụ khác',
    speakWord: 'Nghe phát âm {{word}}',
  },
  quiz: {
    scopeLabel: 'Phạm vi luyện tập',
    prompt: 'Câu này đang dùng thì nào?',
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
  signals: {
    alreadyInPast: 'already (trong quá khứ)',
    forDurationByThen: 'for + khoảng thời gian + by then',
  },
  items: {
    presentSimple: {
      name: 'Hiện tại đơn',
      usage: [
        'Diễn tả thói quen, hành động lặp đi lặp lại.',
        'Diễn tả sự thật hiển nhiên, chân lý.',
        'Diễn tả lịch trình, thời gian biểu cố định (tàu, giờ học...).',
      ],
    },
    presentContinuous: {
      name: 'Hiện tại tiếp diễn',
      usage: [
        'Diễn tả hành động đang xảy ra ngay lúc nói.',
        'Diễn tả hành động tạm thời, đang diễn ra trong 1 giai đoạn.',
        'Diễn tả kế hoạch đã sắp xếp trong tương lai gần.',
      ],
    },
    presentPerfect: {
      name: 'Hiện tại hoàn thành',
      usage: [
        'Hành động đã xảy ra nhưng không rõ/không quan trọng thời điểm cụ thể, còn liên quan tới hiện tại.',
        'Diễn tả kinh nghiệm đã từng trải qua.',
        'Diễn tả hành động vừa mới xảy ra.',
      ],
    },
    presentPerfectContinuous: {
      name: 'Hiện tại hoàn thành tiếp diễn',
      usage: [
        'Nhấn mạnh hành động bắt đầu trong quá khứ và vẫn tiếp diễn tới hiện tại.',
        'Nhấn mạnh khoảng thời gian hành động đã kéo dài liên tục.',
      ],
    },
    pastSimple: {
      name: 'Quá khứ đơn',
      usage: ['Diễn tả hành động đã xảy ra và kết thúc hẳn trong quá khứ, có thời gian xác định.'],
    },
    pastContinuous: {
      name: 'Quá khứ tiếp diễn',
      usage: [
        'Diễn tả hành động đang xảy ra tại 1 thời điểm xác định trong quá khứ.',
        'Diễn tả 2 hành động xảy ra song song trong quá khứ.',
        'Diễn tả hành động đang xảy ra thì bị 1 hành động khác (thì quá khứ đơn) xen vào.',
      ],
    },
    pastPerfect: {
      name: 'Quá khứ hoàn thành',
      usage: ['Diễn tả hành động xảy ra TRƯỚC 1 hành động/thời điểm khác trong quá khứ ("quá khứ của quá khứ").'],
    },
    pastPerfectContinuous: {
      name: 'Quá khứ hoàn thành tiếp diễn',
      usage: ['Nhấn mạnh khoảng thời gian 1 hành động đã kéo dài liên tục TRƯỚC 1 thời điểm khác trong quá khứ.'],
    },
    futureSimple: {
      name: 'Tương lai đơn',
      usage: [
        'Diễn tả dự đoán không có căn cứ chắc chắn.',
        'Diễn tả quyết định đưa ra ngay tại thời điểm nói.',
        'Diễn tả lời hứa, lời đề nghị, lời mời.',
      ],
    },
    futureContinuous: {
      name: 'Tương lai tiếp diễn',
      usage: ['Diễn tả hành động đang diễn ra tại 1 thời điểm xác định trong tương lai.'],
    },
    futurePerfect: {
      name: 'Tương lai hoàn thành',
      usage: ['Diễn tả hành động sẽ HOÀN THÀNH trước 1 thời điểm/hành động khác trong tương lai.'],
    },
    futurePerfectContinuous: {
      name: 'Tương lai hoàn thành tiếp diễn',
      usage: ['Nhấn mạnh khoảng thời gian 1 hành động đã kéo dài liên tục tính đến 1 thời điểm trong tương lai.'],
    },
  },
}

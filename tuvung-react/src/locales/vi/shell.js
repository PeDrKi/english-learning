// Khung app: tải trang, lỗi, onboarding, giao diện sáng/tối, dải offline, thanh hoàn tác…
export default {
  error: {
    title: 'Có lỗi bất ngờ xảy ra',
    fullscreenText: 'Dữ liệu của bạn vẫn an toàn trên máy chủ — thử tải lại trang nhé.',
    inlineText: 'Thử lại, hoặc chuyển sang mục khác ở thanh bên trong lúc chờ.',
    panelTitle: 'Không tải được phần này',
    reload: 'Tải lại trang',
  },
  errorPages: {
    goStudy: 'Về trang Học',
    signOut: 'Đăng xuất',
    notFound: {
      title: 'Không tìm thấy trang này',
      text: 'Địa chỉ dưới đây không có trong app — có thể gõ nhầm, hoặc link đã cũ.',
      open: 'Mở trang {{page}}',
      openList: 'Xem danh sách từ',
    },
    forbidden: {
      title: 'Trang này chỉ dành cho quản trị viên',
      text: 'Tài khoản của bạn không có quyền mở trang Quản trị. Cần quyền này thì nhờ người quản lý app cấp.',
    },
    load: {
      safe: 'Từ vựng và tiến trình học của bạn vẫn an toàn trên máy chủ.',
      offline: {
        title: 'Chưa kết nối được máy chủ',
        text: 'Kiểm tra Wi-Fi hoặc 4G rồi thử lại. Có mạng trở lại là app tự tải lại.',
      },
      rateLimited: { title: 'Bạn thao tác hơi nhanh', text: 'Đợi khoảng một phút rồi bấm Thử lại.' },
      server: {
        title: 'Máy chủ đang gặp sự cố',
        text: 'Đây là lỗi phía máy chủ, không phải do bạn. Thử lại sau ít phút.',
      },
      unknown: { title: 'Không tải được dữ liệu' },
    },
  },
  onboarding: {
    title: 'Chào mừng đến với Từ Vựng!',
    intro: 'Chỉ mất 3 bước để bắt đầu học từ vựng tiếng Anh theo cách nhớ lâu:',
    steps: {
      decks: { title: 'Tạo chủ đề', sub: 'Ví dụ: Du lịch, Công việc, IELTS…' },
      add: { title: 'Thêm từ vựng', sub: 'Tra cứu tự động IPA, phát âm, ví dụ' },
      study: { title: 'Bắt đầu học', sub: 'Flashcard nhắc bạn đúng lúc cần ôn' },
    },
    starter: {
      intro: 'Chưa muốn gõ từ? Lấy sẵn một bộ rồi học thử ngay — sửa hay xoá lúc nào cũng được:',
      added_other: 'Đã thêm {{count}} từ — bắt đầu học thôi!',
      sets: {
        daily: { deck: 'Giao tiếp hằng ngày' },
        work: { deck: 'Công việc & email' },
        ielts: { deck: 'IELTS cơ bản' },
      },
    },
  },
  theme: {
    mode: { system: 'Theo hệ thống', light: 'Sáng', dark: 'Tối' },
    shown: { light: 'sáng', dark: 'tối' },
    title: 'Giao diện: {{mode}}',
    ariaLabel: 'Giao diện: {{mode}} (đang hiện {{shown}}) — bấm để đổi',
  },
  offline: {
    pending_other:
      '<b>Ngoại tuyến</b> · {{count}} kết quả học chờ đồng bộ<wide> — vẫn học tiếp được; thêm, sửa, xoá cần có mạng.</wide>',
    usingLocal:
      '<b>Ngoại tuyến</b> · đang dùng dữ liệu lưu trên máy<wide> — vẫn học tiếp được; thêm, sửa, xoá cần có mạng.</wide>',
    syncing_other: 'Đang đồng bộ {{count}} kết quả học…',
    retryLabel: 'Thử kết nối lại',
    retrying: 'Đang thử…',
  },
  undo: {
    wordDeleted: 'Đã xoá từ "{{word}}"',
    deckDeleted: 'Đã xoá chủ đề con "{{name}}"',
    action: 'Hoàn tác',
  },
  leaveDraft: {
    title: 'Rời khỏi trang đang soạn?',
    text: 'Nội dung bạn vừa nhập ở tab "Thêm từ" chưa được lưu và sẽ mất nếu rời đi.',
    confirm: 'Rời trang',
  },
  toast: {
    settingsSaveFailed: 'Lỗi lưu cài đặt: {{message}}',
  },
}

// Hộp thoại "Cài đặt học".
export default {
  title: 'Cài đặt học',
  description: 'Chia việc học thành những phiên ngắn, vừa với quãng thời gian rảnh của bạn.',
  sessionSize: 'Số thẻ mỗi phiên',
  sessionSizeOption_other: '{{count}} thẻ — khoảng {{minutes}} phút',
  dailyGoal: 'Mục tiêu mỗi ngày (lượt ôn)',
  newCardsPerDay: 'Từ mới mỗi ngày',
  reviewsPerDay: 'Thẻ ôn lại tối đa mỗi ngày',
  reviewsPerDayHint:
    'Nghỉ vài hôm quay lại sẽ không bị dồn thẻ: phần vượt giới hạn tự dàn sang các ngày sau, thẻ quá hạn lâu nhất được ôn trước.',
  minutes: {
    title: 'Mỗi ngày bạn có bao nhiêu phút?',
    option_other: '{{count}} phút',
    estimate: 'Khi đã vào nhịp, mỗi ngày cần khoảng {{minutes}} phút (gồm cả ôn lại từ cũ).',
  },
  reminder: {
    title: 'Nhắc học hằng ngày',
    hourOption: '{{hour}}:00',
    turnOn: 'Bật trên máy này',
    turnOff: 'Tắt trên máy này',
    test: 'Gửi thử',
    hintOn:
      'Máy này sẽ nhận nhắc — nhưng chỉ khi hôm đó bạn chưa học và có thẻ đến hạn. Bấm “Gửi thử” để xem thông báo hiện ra thế nào. Trên máy tính, trình duyệt phải đang chạy (kể cả chỉ chạy nền) mới nhận được.',
    hintOff: 'Bật để được nhắc đúng giờ bạn chọn. Mỗi thiết bị bật riêng.',
    blockedHint:
      'Trình duyệt đang chặn thông báo của trang này nên không bật được. Trên máy tính: bấm biểu tượng ổ khoá (hoặc 🔔) ở đầu thanh địa chỉ → cho phép Thông báo → tải lại trang.',
    on: 'Đã bật nhắc lúc {{hour}}:00.',
    testSent: 'Đã gửi thông báo thử. Không thấy gì sau vài giây thì kiểm tra cài đặt thông báo của hệ điều hành.',
    testFailed: 'Không gửi được thông báo thử. Thử tắt rồi bật lại nhắc học trên máy này.',
    denied: 'Trình duyệt đang chặn thông báo của trang này — mở phần cài đặt trang để cho phép lại.',
    unsupported: 'Trình duyệt này chưa nhận được thông báo. Trên iPhone cần cài app vào màn hình chính trước.',
    saveFailed: 'Không lưu được đăng ký nhắc học. Thử lại sau nhé.',
  },
}

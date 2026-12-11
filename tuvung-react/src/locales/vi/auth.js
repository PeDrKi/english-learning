// Màn đăng nhập / đăng ký / quên mật khẩu / đặt lại mật khẩu.
export default {
  heading: 'Học từ vựng<br/>tiếng Anh',
  sessionEnded: {
    expired: 'Phiên đăng nhập đã hết hạn. Đăng nhập lại để tiếp tục — bạn sẽ quay về đúng trang đang dùng.',
    disabled:
      'Tài khoản này đã bị khoá nên bạn đã bị đăng xuất. Liên hệ người quản lý app nếu bạn nghĩ đây là nhầm lẫn.',
  },
  tabs: {
    label: 'Đăng nhập hoặc đăng ký',
    login: 'Đăng nhập',
    signup: 'Đăng ký',
  },
  fields: {
    displayName: 'Tên hiển thị (không bắt buộc)',
    email: 'Email',
    password: 'Mật khẩu',
    showPassword: 'Hiện mật khẩu',
    hidePassword: 'Ẩn mật khẩu',
    passwordHint_other: 'Tối thiểu {{count}} ký tự.',
  },
  submit: {
    login: 'Đăng nhập',
    signup: 'Tạo tài khoản',
    forgot: 'Gửi liên kết đặt lại',
  },
  submitBusy: {
    login: 'Đăng nhập — đang xử lý',
    signup: 'Tạo tài khoản — đang xử lý',
    forgot: 'Gửi liên kết đặt lại — đang xử lý',
  },
  forgot: {
    link: 'Quên mật khẩu?',
    title: 'Đặt lại mật khẩu',
    intro: 'Nhập email đã đăng ký, mình sẽ gửi liên kết để bạn đặt mật khẩu mới.',
    sent: 'Nếu email này đã đăng ký, bạn sẽ nhận được link đặt lại mật khẩu trong vài phút. Kiểm tra cả mục spam.',
    backToLogin: '← Quay lại đăng nhập',
  },
  reset: {
    title: 'Đặt mật khẩu mới',
    newPassword: 'Mật khẩu mới',
    confirmPassword: 'Nhập lại mật khẩu',
    submit: 'Lưu mật khẩu mới',
    submitBusy: 'Lưu mật khẩu mới — đang xử lý',
    tooShort_other: 'Mật khẩu cần tối thiểu {{count}} ký tự.',
    mismatch: 'Hai mật khẩu chưa khớp nhau.',
    done: 'Đã đổi mật khẩu thành công! Các thiết bị khác đã được đăng xuất để bảo đảm an toàn.',
    enterApp: 'Vào ứng dụng',
    invalidLink: 'Link đặt lại mật khẩu không hợp lệ — hãy yêu cầu link mới.',
  },
  verify: {
    title: 'Xác nhận email',
    sent: 'Mình đã gửi link xác nhận tới <b>{{email}}</b>. Mở email đó và bấm vào link để kích hoạt tài khoản.',
    notVerified:
      'Tài khoản <b>{{email}}</b> chưa được xác nhận. Hãy bấm link trong email mình đã gửi, hoặc gửi lại link mới.',
    hint: 'Không thấy email? Xem mục Spam hoặc Quảng cáo. Link dùng được 24 giờ; bấm link là vào app luôn.',
    resend: 'Gửi lại email xác nhận',
    resendIn_other: 'Gửi lại sau {{count}} giây',
    resent: 'Đã gửi lại. Kiểm tra hộp thư nhé.',
    backToLogin: '← Quay lại đăng nhập',
    done: 'Đã xác nhận email. Chào mừng bạn!',
  },
}

// Hộp thoại "Tài khoản" (AccountModal) + mô tả thiết bị (lib/userAgent.js).
export default {
  title: 'Tài khoản',
  profile: {
    heading: 'Tên hiển thị',
    label: 'Tên của bạn',
    hint: 'Hiện ở thanh bên và trong nhóm thay cho email. Tối đa {{max}} ký tự; để trống để dùng email.',
    submit: 'Lưu tên',
    saved: 'Đã lưu tên hiển thị.',
  },
  password: {
    heading: 'Đổi mật khẩu',
    current: 'Mật khẩu hiện tại',
    new: 'Mật khẩu mới',
    minHint: 'Tối thiểu {{min}} ký tự.',
    confirm: 'Nhập lại mật khẩu mới',
    submit: 'Đổi mật khẩu',
    tooShort: 'Mật khẩu mới cần tối thiểu {{min}} ký tự.',
    mismatch: 'Hai mật khẩu mới chưa khớp nhau.',
    changed: 'Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.',
  },
  sessions: {
    heading: 'Thiết bị đang đăng nhập',
    loadFailed: 'Không tải được danh sách thiết bị: {{message}}',
    thisDevice: 'Thiết bị này',
    activity: 'Đăng nhập {{signedIn}} · Hoạt động gần nhất {{lastActive}}',
    signOut: 'Đăng xuất',
    signOutOthers: 'Đăng xuất tất cả thiết bị khác',
    delayNote: 'Thiết bị vừa bị đăng xuất có thể còn dùng được thêm tối đa 15 phút trước khi bị yêu cầu đăng nhập lại.',
    revokeFailed: 'Lỗi đăng xuất thiết bị: {{message}}',
    revoked: 'Đã đăng xuất thiết bị đó.',
    revokedOthers: 'Đã đăng xuất các thiết bị khác.',
    othersConfirm: {
      title: 'Đăng xuất các thiết bị khác?',
      text: 'Mọi thiết bị khác đang đăng nhập tài khoản này sẽ phải đăng nhập lại. Thiết bị này giữ nguyên.',
      ok: 'Đăng xuất thiết bị khác',
    },
  },
  delete: {
    heading: 'Xoá tài khoản',
    description:
      'Xoá vĩnh viễn tài khoản cùng mọi dữ liệu cá nhân. Chủ đề và từ bạn đã góp vào nhóm vẫn được giữ lại cho nhóm. Nên sao lưu (tab Chủ đề) trước khi xoá.',
    open: 'Xoá tài khoản…',
    passwordLabel: 'Nhập mật khẩu để xác nhận',
    submit: 'Xoá vĩnh viễn',
    confirm: {
      title: 'Xoá vĩnh viễn tài khoản?',
      text: 'Toàn bộ chủ đề, từ vựng, câu giao tiếp và tiến trình học cá nhân của bạn sẽ bị xoá và KHÔNG khôi phục được.',
      ok: 'Xoá tài khoản',
    },
  },
  device: {
    unknown: 'Thiết bị không rõ',
    browserOnSystem: '{{browser}} trên {{system}}',
  },
}

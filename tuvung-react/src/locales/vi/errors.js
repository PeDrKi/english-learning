// Lỗi từ backend, tra theo `code` (xem lib/apiErrors.js). Ở tiếng Việt, phần lớn lỗi hiện thẳng
// `message` của backend; các khoá dưới đây dùng cho lỗi do frontend tự tạo và làm fallback.
export default {
  network_error: 'Không kết nối được máy chủ — kiểm tra mạng và thử lại.',
  server: 'Máy chủ gặp lỗi. Thử lại sau ít phút.',
  unknown: 'Có lỗi xảy ra, thử lại nhé.',
  badRequest: 'Yêu cầu không hợp lệ.',
  unauthorized: 'Bạn cần đăng nhập để tiếp tục.',
  forbidden: 'Bạn không có quyền thực hiện thao tác này.',
  notFound: 'Không tìm thấy.',
  conflict: 'Thao tác xung đột với dữ liệu hiện có.',
  rate_limited: 'Bạn thao tác quá nhanh. Chờ một chút rồi thử lại.',
  validation_error: 'Thông tin nhập chưa hợp lệ.',
  invalid_credentials: 'Sai email hoặc mật khẩu.',
  invalid_current_password: 'Mật khẩu hiện tại không đúng.',
  email_taken: 'Email này đã được đăng ký.',
  email_not_verified: 'Bạn chưa xác nhận email. Hãy bấm link trong email đã gửi, hoặc gửi lại link.',
  community_blocked: 'Tài khoản của bạn đã bị tạm khoá các tính năng cộng đồng.',
  deck_hidden: 'Chủ đề này đã bị quản trị viên gỡ khỏi cộng đồng — không chia sẻ lại được.',
  invalid_verify_token:
    'Link xác nhận không hợp lệ, đã dùng hoặc đã hết hạn. Hãy đăng nhập — nếu chưa xác nhận, bạn có thể gửi lại link.',
  invalid_token: 'Liên kết không hợp lệ hoặc đã hết hạn.',
  invalid_refresh_token: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
  token_expired: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
  account_disabled: 'Tài khoản đã bị khoá. Liên hệ quản trị viên nếu bạn cho là nhầm lẫn.',
  deck_not_found: 'Không tìm thấy chủ đề con.',
  chapter_not_found: 'Không tìm thấy chủ đề.',
  chapter_scope_mismatch:
    'Chủ đề con của nhóm chỉ xếp được vào chủ đề của đúng nhóm đó; chủ đề con cá nhân chỉ vào chủ đề cá nhân.',
  group_not_found: 'Không tìm thấy nhóm.',
  last_admin: 'Nhóm phải còn ít nhất một trưởng nhóm. Hãy đặt người khác làm trưởng nhóm trước.',
  invalid_cursor: 'Không tải tiếp được danh sách. Tải lại trang rồi thử lại.',
  quota_exceeded: 'Bạn đã đạt giới hạn cho phép.',
}

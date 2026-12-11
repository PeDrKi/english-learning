// Tên để hiển thị 1 người dùng: tên tự đặt (display_name) nếu có, không thì email.
// Dùng cho cả người đang đăng nhập (user từ useAuth) lẫn thành viên nhóm / danh sách quản trị.
export function displayNameOf(user) {
  return user?.display_name || user?.email || ''
}

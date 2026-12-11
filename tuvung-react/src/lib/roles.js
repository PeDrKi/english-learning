// Vai trò toàn hệ thống (BE: users.role) — khác với vai trò trong TỪNG nhóm (trưởng nhóm/thành viên).
//   user        — người dùng thường.
//   admin       — quản lý mọi nhóm và nội dung nhóm.
//   super_admin — như admin, thêm quản lý tài khoản (tab "Quản trị").
// Đây chỉ là nhãn hiển thị + gợi ý ẩn/hiện giao diện; quyền thật do BE thực thi.
import i18n from '../i18n'

// Khoá dịch của nhãn — dịch lúc gọi (không dịch ở cấp module) để đổi ngôn ngữ là nhãn đổi theo.
export const SYSTEM_ROLE_LABEL_KEY = {
  user: 'admin:roles.user',
  admin: 'admin:roles.admin',
  super_admin: 'admin:roles.superAdmin',
}

export const systemRoleLabel = (role) => i18n.t(SYSTEM_ROLE_LABEL_KEY[role] || SYSTEM_ROLE_LABEL_KEY.user)

// Admin hoặc super admin. Dùng cờ BE trả sẵn; `is_super_admin` là dự phòng cho phiên cũ còn nhớ
// trên máy từ trước khi có cột role.
export const isSystemAdminUser = (user) => Boolean(user?.is_admin || user?.is_super_admin)
export const isSuperAdminUser = (user) => Boolean(user?.is_super_admin)

// Thông báo lỗi xác thực hiển thị cho người dùng, theo ngôn ngữ giao diện.
//
// Nhận ĐỐI TƯỢNG lỗi (Error có `code`/`status` do AuthContext ném ra) → đi qua apiErrorMessage:
// tiếng Việt hiện thẳng `message` của BE, ngôn ngữ khác dịch theo `code`. Lỗi do chính frontend
// tạo ra mang `i18nKey` → dịch theo khoá đó. Vẫn nhận chuỗi (cách gọi cũ `err.message`): chuỗi
// có nội dung được giữ nguyên, rỗng → thông báo chung. Gọi trong lúc render (component có
// useTranslation()) để thông báo đổi theo khi người dùng đổi ngôn ngữ.
import i18n from '../i18n'
import { apiErrorMessage } from './apiErrors'

export function translateAuthError(error) {
  if (typeof error === 'string') return error.trim() ? error : i18n.t('errors:unknown')
  if (!error) return i18n.t('errors:unknown')
  if (error.i18nKey) return i18n.t(error.i18nKey)
  const message = apiErrorMessage(error)
  return message && message.trim() ? message : i18n.t('errors:unknown')
}

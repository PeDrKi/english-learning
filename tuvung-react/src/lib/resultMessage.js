// Thông điệp khích lệ dùng chung cho màn "Kết quả" của Quiz và Chính tả — cùng 1 hàm để 2 nơi
// luôn nhất quán giọng điệu, và để dễ tinh chỉnh ngưỡng/câu chữ ở 1 chỗ duy nhất.
//
// Nguyên tắc: KHÔNG chê bai/tạo cảm giác thất bại kể cả khi điểm thấp — chỉ đơn giản khích lệ
// luyện lại. Người học nản vì bị chê điểm thấp sẽ bỏ học, còn 1 câu trung lập/động viên thì không
// có gì để mất. Tương tự tinh thần của SessionComplete ở StudyPanel (xem lib SRS: "quên" là bình
// thường, không phải thất bại).
// Gọi trong lúc render — component hiển thị kết quả phải có useTranslation() để tự vẽ lại khi đổi
// ngôn ngữ.
import i18n from '../i18n'

export function resultMessage(pct) {
  if (pct === 100) return i18n.t('quiz:resultMessage.perfect')
  if (pct >= 80) return i18n.t('quiz:resultMessage.great')
  if (pct >= 50) return i18n.t('quiz:resultMessage.good')
  return i18n.t('quiz:resultMessage.keepGoing')
}

// "Mỗi ngày bạn có mấy phút?" → số từ mới / thẻ ôn / mục tiêu mỗi ngày vừa với quỹ thời gian đó.
//
// Người bận không biết "20 từ mới mỗi ngày" nặng cỡ nào. Mô phỏng đúng lịch ôn của app
// (lib/srs.js, cả hai chiều, 10% Quên / 15% Khó / 65% Tốt / 10% Dễ — xem dailyPlan.test.js) cho
// thấy sau 2–3 tháng, MỖI từ mới/ngày kéo theo khoảng 14 lượt ôn mỗi ngày: 20 từ mới/ngày ≈ 280
// lượt ≈ 47 phút — gấp mấy lần quỹ thời gian của người chỉ có 10 phút, và giới hạn 100 thẻ ôn/ngày
// chỉ che đi bằng một hàng thẻ tồn đọng dài mãi. Vì vậy hỏi thẳng số phút rồi suy ra con số.
import { SECONDS_PER_CARD } from './studyQueue'

export const MINUTE_OPTIONS = [5, 10, 15, 20, 30]
export const REVIEWS_PER_NEW_WORD = 14
const CARDS_PER_MINUTE = 60 / SECONDS_PER_CARD

export function planForMinutes(minutes) {
  const cards = Math.round(minutes * CARDS_PER_MINUTE)
  return {
    newCardsPerDay: Math.max(1, Math.floor(cards / REVIEWS_PER_NEW_WORD)),
    reviewsPerDay: Math.max(10, cards),
    dailyGoal: cards,
  }
}

// Ước tính số phút mỗi ngày khi đã vào nhịp, với một số từ mới/ngày — hiện cạnh ô "Từ mới mỗi ngày".
export function estimateDailyMinutes(newCardsPerDay) {
  return Math.round((newCardsPerDay * REVIEWS_PER_NEW_WORD * SECONDS_PER_CARD) / 60)
}

// Lời hỏi số phút (sau phiên học) chỉ hỏi một lần mỗi trình duyệt, và chỉ hỏi người còn để số từ
// mới mặc định — ai đã tự chỉnh trong Cài đặt là đã biết mình muốn gì.
const ASKED_KEY = 'tuvung-minutes-asked'
// Mặc định CŨ (trước migration 010). Ai đã lưu cài đặt từ hồi đó vẫn còn 20 trong database — đó
// đúng là nhóm đang bị dồn ~47 phút/ngày, nên vẫn hỏi họ như người để mặc định.
const LEGACY_DEFAULT_NEW_CARDS = 20

export function shouldAskMinutes(newCardsPerDay, defaultNewCards) {
  if (newCardsPerDay !== defaultNewCards && newCardsPerDay !== LEGACY_DEFAULT_NEW_CARDS) return false
  try {
    return localStorage.getItem(ASKED_KEY) !== '1'
  } catch {
    return false // không đọc được thì thôi không hỏi — hỏi đi hỏi lại mỗi phiên còn tệ hơn
  }
}

export function markMinutesAsked() {
  try {
    localStorage.setItem(ASKED_KEY, '1')
  } catch {
    // bỏ qua
  }
}

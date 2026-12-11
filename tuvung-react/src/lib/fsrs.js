// Mô hình trí nhớ FSRS-6 (Free Spaced Repetition Scheduler, mã nguồn mở, dùng trong Anki từ bản 23.10).
// Mỗi thẻ có 2 con số:
//   - stability S (ngày): sau S ngày không ôn, khả năng còn nhớ giảm còn 90%.
//   - difficulty D (1–10): thẻ khó thì S tăng chậm sau mỗi lần nhớ được.
// Sau mỗi lần chấm, mô hình cập nhật S và D từ điểm chấm và số ngày đã trôi qua; lịch ôn kế tiếp
// là lúc khả năng nhớ rơi xuống mức mong muốn (DESIRED_RETENTION).
//
// Công thức và bộ tham số mặc định chép từ bản cài đặt tham chiếu ts-fsrs 5.x (FSRS-6), đã đối
// chiếu từng bước bằng mô phỏng ngẫu nhiên — xem fsrs.test.js. Bộ tham số mặc định được tối ưu
// trên hàng trăm triệu lượt ôn Anki; khi có đủ lượt ôn thật (~1.000/người) có thể tối ưu riêng.

// Điểm chấm theo quy ước FSRS: 1 = Quên, 2 = Khó, 3 = Tốt, 4 = Dễ.
export const DEFAULT_W = Object.freeze([
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483,
  0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
])
export const DESIRED_RETENTION = 0.9
const S_MIN = 0.001
const S_MAX = 36500

const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi)
// ts-fsrs làm tròn 8 chữ số ở mỗi bước; làm giống hệt để kết quả khớp tới từng chữ số.
const round8 = (x) => Math.round(x * 1e8) / 1e8

function decayFactor(w) {
  const decay = -w[20]
  return { decay, factor: round8(Math.exp(Math.log(0.9) / decay) - 1) }
}

// Khả năng còn nhớ (0–1) sau `days` ngày, với độ ổn định `s`.
export function retrievability(days, s, w = DEFAULT_W) {
  const { decay, factor } = decayFactor(w)
  return round8(Math.pow(1 + (factor * days) / s, decay))
}

// Số ngày tới lần ôn kế tiếp để khả năng nhớ lúc đó đúng bằng `retention`.
export function intervalDays(s, retention = DESIRED_RETENTION, w = DEFAULT_W) {
  const { decay, factor } = decayFactor(w)
  return (s / factor) * (Math.pow(retention, 1 / decay) - 1)
}

const initStability = (g, w) => Math.max(w[g - 1], 0.1)
const initDifficulty = (g, w) => round8(w[4] - Math.exp((g - 1) * w[5]) + 1)

function nextDifficulty(d, g, w) {
  const delta = -w[6] * (g - 3)
  const next = d + round8((delta * (10 - d)) / 9) // càng gần 10 càng tăng chậm
  return clamp(round8(w[7] * initDifficulty(4, w) + (1 - w[7]) * next), 1, 10)
}

function recallStability(d, s, r, g, w) {
  const hardPenalty = g === 2 ? w[15] : 1
  const easyBonus = g === 4 ? w[16] : 1
  const inc = Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp((1 - r) * w[10]) - 1)
  return round8(clamp(s * (1 + inc * hardPenalty * easyBonus), S_MIN, S_MAX))
}

function forgetStability(d, s, r, w) {
  const after = round8(
    clamp(w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]), S_MIN, S_MAX),
  )
  return clamp(round8(s / Math.exp(w[17] * w[18])), S_MIN, after)
}

// Ôn lại trong cùng ngày (VD thẻ "Quên" quay lại sau 10 phút): chưa đủ thời gian để quên theo
// đường cong, nên dùng công thức ngắn hạn riêng.
function shortTermStability(s, g, w) {
  const inc = Math.pow(s, -w[19]) * Math.exp(w[17] * (g - 3 + w[18]))
  return round8(clamp(s * (g >= 2 ? Math.max(inc, 1) : inc), S_MIN, S_MAX))
}

/**
 * Trạng thái trí nhớ mới sau 1 lần chấm.
 * @param {{stability:number, difficulty:number}|null} state  null = thẻ chưa có trạng thái FSRS
 * @param {number} days  số ngày (nguyên) từ lần ôn trước; 0 = ôn lại trong ngày
 * @param {1|2|3|4} g    điểm chấm FSRS
 */
export function nextState(state, days, g, w = DEFAULT_W) {
  if (!state) return { stability: initStability(g, w), difficulty: clamp(initDifficulty(g, w), 1, 10) }
  const { stability: s, difficulty: d } = state
  let stability
  if (days === 0) stability = shortTermStability(s, g, w)
  else {
    const r = retrievability(days, s, w)
    stability = g === 1 ? forgetStability(d, s, r, w) : recallStability(d, s, r, g, w)
  }
  return { stability, difficulty: nextDifficulty(d, g, w) }
}

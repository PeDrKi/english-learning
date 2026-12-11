// Thông điệp + ăn mừng mốc chuỗi ngày học liên tục (🔥 ở StatsPanel) — tách riêng khỏi
// computeStreak() (chỉ tính SỐ) để 2 việc "tính chuỗi" và "diễn giải/ăn mừng chuỗi" độc lập,
// dễ test riêng từng phần.

import i18n from '../i18n'

// Các mốc đáng ăn mừng, tăng dần — dùng cho cả thông điệp theo mốc lẫn việc chọn mốc MỚI đạt được.
export const STREAK_MILESTONES = [3, 7, 30, 100, 365]

const STORAGE_KEY_PREFIX = 'tuvung-streak-celebrated-'

// Câu mô tả ngắn đặt cạnh số ngày ở thẻ 🔥 — càng dài chuỗi, giọng điệu càng "ăn mừng" hơn; chuỗi
// bằng 0 KHÔNG bị chê ("mất chuỗi") mà chỉ mời gọi bắt đầu lại, tránh cảm giác bị trách.
export function streakMessage(streak) {
  if (streak <= 0) return i18n.t('study:streak.messageNone')
  if (streak === 1) return i18n.t('study:streak.messageFirstDay')
  if (streak < 3) return i18n.t('study:streak.messageBuilding')
  if (streak < 7) return i18n.t('study:streak.messageSteady')
  if (streak < 30) return i18n.t('study:streak.messageWeek')
  if (streak < 100) return i18n.t('study:streak.messageMonth')
  return i18n.t('study:streak.messageHabit')
}

// Mốc CAO NHẤT mà streak đã đạt/vượt qua, hoặc null nếu chưa đạt mốc nào.
export function highestMilestoneReached(streak) {
  let result = null
  for (const m of STREAK_MILESTONES) {
    if (streak >= m) result = m
  }
  return result
}

function storageKey(userId) {
  return `${STORAGE_KEY_PREFIX}${userId || 'anon'}`
}

function readCelebrated(userId) {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

// Nếu streak vừa đạt tới 1 mốc CHƯA từng ăn mừng trước đó (lưu theo từng người dùng, để tài khoản
// khác trên cùng máy không bị ảnh hưởng), trả về mốc đó và ghi nhớ lại — gọi 1 lần là đủ, các lần
// gọi sau với cùng mốc sẽ trả về null cho tới khi đạt mốc kế tiếp. Nếu localStorage không dùng
// được (chế độ duyệt web riêng tư nghiêm ngặt...), không ăn mừng lại — thà bỏ lỡ 1 lần ăn mừng còn
// hơn hiện đi hiện lại toast mỗi lần vào màn Thống kê.
export function claimNewMilestone(streak, userId) {
  const milestone = highestMilestoneReached(streak)
  if (!milestone) return null
  const celebrated = readCelebrated(userId)
  if (celebrated.includes(milestone)) return null
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify([...celebrated, milestone]))
  } catch {
    return null
  }
  return milestone
}

export function milestoneCelebrationText(milestone) {
  return i18n.t('study:streak.milestone', { days: milestone })
}

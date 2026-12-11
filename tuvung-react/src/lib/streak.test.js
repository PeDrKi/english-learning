import { beforeEach, describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { streakMessage, highestMilestoneReached, claimNewMilestone, milestoneCelebrationText } from './streak'

beforeEach(() => {
  localStorage.clear()
})

describe('streakMessage', () => {
  it('chuỗi = 0: mời bắt đầu, không chê "mất chuỗi"', () => {
    expect(streakMessage(0)).not.toMatch(/mất/i)
    expect(streakMessage(0)).toMatch(/bắt đầu/i)
  })

  it('chuỗi tăng dần cho giọng điệu "ăn mừng" hơn', () => {
    expect(streakMessage(1)).toBeTruthy()
    expect(streakMessage(5)).toBeTruthy()
    expect(streakMessage(10)).toBeTruthy()
    expect(streakMessage(50)).toBeTruthy()
    expect(streakMessage(200)).toBeTruthy()
  })
})

describe('highestMilestoneReached', () => {
  it('trả về null khi chưa đạt mốc nào', () => {
    expect(highestMilestoneReached(2)).toBeNull()
  })

  it('trả về đúng mốc CAO NHẤT đã đạt', () => {
    expect(highestMilestoneReached(3)).toBe(3)
    expect(highestMilestoneReached(6)).toBe(3)
    expect(highestMilestoneReached(7)).toBe(7)
    expect(highestMilestoneReached(99)).toBe(30)
    expect(highestMilestoneReached(100)).toBe(100)
  })
})

describe('claimNewMilestone', () => {
  it('lần đầu đạt mốc 3 ngày → trả về 3', () => {
    expect(claimNewMilestone(3, 'u1')).toBe(3)
  })

  it('gọi lại lần 2 với cùng mốc (chưa lên mốc mới) → trả về null, không ăn mừng lặp lại', () => {
    claimNewMilestone(3, 'u1')
    expect(claimNewMilestone(3, 'u1')).toBeNull()
    expect(claimNewMilestone(5, 'u1')).toBeNull() // vẫn ở mốc 3, chưa tới mốc 7
  })

  it('lên mốc mới (7 ngày) sau khi đã ăn mừng mốc 3 → trả về 7', () => {
    claimNewMilestone(3, 'u1')
    expect(claimNewMilestone(7, 'u1')).toBe(7)
  })

  it('2 người dùng khác nhau trên cùng máy có trạng thái ăn mừng độc lập', () => {
    claimNewMilestone(3, 'u1')
    expect(claimNewMilestone(3, 'u2')).toBe(3)
  })

  it('chuỗi = 0 → không có mốc nào để ăn mừng', () => {
    expect(claimNewMilestone(0, 'u1')).toBeNull()
  })
})

describe('milestoneCelebrationText', () => {
  it('nhắc đúng số ngày của mốc', () => {
    expect(milestoneCelebrationText(30)).toMatch(/30 ngày/)
  })

  it('tiếng Anh khi đổi ngôn ngữ', async () => {
    await i18n.changeLanguage('en')
    expect(milestoneCelebrationText(30)).toBe('🔥 You passed the 30-day streak mark — impressive!')
    expect(streakMessage(0)).toMatch(/start a new streak/)
  })
})

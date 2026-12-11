import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import StudySessionComplete from './StudySessionComplete'

let settings = {}
vi.mock('../contexts/useSettings', () => ({ useSettings: () => ({ settings, updateSettings: vi.fn() }) }))
vi.mock('../contexts/useToast', () => ({ useToast: () => vi.fn() }))
vi.mock('./ReminderPrompt', () => ({ default: () => <div>LOI-MOI-NHAC-HOC</div> }))

const props = {
  sessionGrades: { 0: 0, 1: 0, 2: 5, 3: 0 },
  remainingToday: 0,
  nextSize: 10,
  onContinue: () => {},
  reviewsToday: 5,
  dailyGoal: 20,
  streak: 1,
  onViewStats: () => {},
}

beforeEach(() => localStorage.clear())

describe('StudySessionComplete — mỗi lần chỉ một lời mời', () => {
  it('còn để số từ mới mặc định → hỏi số phút, chưa mời bật nhắc', () => {
    settings = { newCardsPerDay: 5 }
    render(<StudySessionComplete {...props} />)
    expect(screen.getByText('Mỗi ngày bạn có mấy phút?')).toBeInTheDocument()
    expect(screen.queryByText('LOI-MOI-NHAC-HOC')).not.toBeInTheDocument()
  })

  it('đã tự chỉnh số từ mới → không hỏi số phút, hiện lời mời nhắc học', () => {
    settings = { newCardsPerDay: 6 }
    render(<StudySessionComplete {...props} />)
    expect(screen.queryByText('Mỗi ngày bạn có mấy phút?')).not.toBeInTheDocument()
    expect(screen.getByText('LOI-MOI-NHAC-HOC')).toBeInTheDocument()
  })
})

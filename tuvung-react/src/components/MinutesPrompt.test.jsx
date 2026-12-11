import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MinutesPrompt from './MinutesPrompt'
import { shouldAskMinutes } from '../lib/dailyPlan'

const updateSettings = vi.fn()
const toast = vi.fn()
vi.mock('../contexts/useSettings', () => ({ useSettings: () => ({ settings: {}, updateSettings }) }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('MinutesPrompt', () => {
  it('chọn "10 phút" → đặt 4 từ mới, 60 thẻ ôn, mục tiêu 60; ẩn đi và không hỏi lại', async () => {
    const user = userEvent.setup()
    render(<MinutesPrompt />)
    await user.click(screen.getByRole('button', { name: '10 phút' }))
    expect(updateSettings).toHaveBeenCalledWith({ newCardsPerDay: 4, reviewsPerDay: 60, dailyGoal: 60 })
    expect(toast).toHaveBeenCalledWith('Đã đặt cho 10 phút mỗi ngày: 4 từ mới mỗi ngày.', 'success')
    expect(screen.queryByText('Mỗi ngày bạn có mấy phút?')).not.toBeInTheDocument()
    expect(shouldAskMinutes(20, 20)).toBe(false)
  })

  it('"Để sau": không đổi cài đặt, không hỏi lại', async () => {
    const user = userEvent.setup()
    render(<MinutesPrompt />)
    await user.click(screen.getByRole('button', { name: 'Để sau' }))
    expect(updateSettings).not.toHaveBeenCalled()
    expect(shouldAskMinutes(20, 20)).toBe(false)
  })
})

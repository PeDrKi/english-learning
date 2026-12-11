import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import OnboardingCard from './OnboardingCard'
import { STARTER_SETS } from '../lib/starterSets'

const createDeck = vi.fn(async (name) => ({ id: 'd-new', name }))
const bulkAddWords = vi.fn(async (rows) => ({ imported: rows.length, skipped: 0 }))
const toast = vi.fn()

vi.mock('../contexts/useData', () => ({ useData: () => ({ createDeck, bulkAddWords }) }))
vi.mock('../contexts/useToast', () => ({ useToast: () => toast }))

describe('OnboardingCard', () => {
  it('3 bước dẫn sang đúng tab', async () => {
    const onNavigate = vi.fn()
    const user = userEvent.setup()
    render(<OnboardingCard onNavigate={onNavigate} />)
    await user.click(screen.getByRole('button', { name: /Tạo chủ đề/ }))
    expect(onNavigate).toHaveBeenCalledWith('decks')
  })

  it('bấm một bộ từ mẫu: tạo chủ đề, thêm cả bộ, rồi sang màn Học', async () => {
    const onNavigate = vi.fn()
    const user = userEvent.setup()
    render(<OnboardingCard onNavigate={onNavigate} />)

    await user.click(screen.getByRole('button', { name: /Giao tiếp hằng ngày/ }))

    await waitFor(() => expect(bulkAddWords).toHaveBeenCalled())
    expect(createDeck).toHaveBeenCalledWith('Giao tiếp hằng ngày')
    const [rows, deckId] = bulkAddWords.mock.calls[0]
    expect(rows).toHaveLength(20)
    expect(rows[0]).toEqual({ word: expect.any(String), meaning: expect.any(String) })
    expect(deckId).toBe('d-new')
    expect(onNavigate).toHaveBeenCalledWith('study')
  })

  it('mỗi bộ từ mẫu: không có từ nào trùng nhau trong cùng bộ, không có dòng thiếu nghĩa', () => {
    for (const set of STARTER_SETS) {
      const keys = set.words.map(([w]) => w.toLowerCase())
      expect(new Set(keys).size).toBe(keys.length)
      for (const [word, meaning] of set.words) {
        expect(word.trim()).toBe(word)
        expect(meaning.trim().length).toBeGreaterThan(0)
      }
    }
  })
})

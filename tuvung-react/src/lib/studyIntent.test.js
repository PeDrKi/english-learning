import { beforeEach, expect, it } from 'vitest'
import { requestStudyDeck, takeStudyDeck } from './studyIntent'

beforeEach(() => sessionStorage.clear())

it('chủ đề cần học được đọc đúng một lần', () => {
  expect(takeStudyDeck()).toBeNull()
  requestStudyDeck('d1')
  expect(takeStudyDeck()).toBe('d1')
  expect(takeStudyDeck()).toBeNull()
})

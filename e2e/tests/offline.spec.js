import { expect, test } from '@playwright/test'
import { SAMPLE_WORDS, apiRegister, login, seedWords, sql } from '../support/helpers.js'

const reviewsOf = async (userId) =>
  (await sql('select count(*)::int as n from review_log where user_id = $1', [userId]))[0].n

test('học lúc mất mạng: kết quả xếp hàng trên máy, có mạng lại thì tự đồng bộ lên máy chủ', async ({ page, context }) => {
  const user = await apiRegister()
  await seedWords(user, SAMPLE_WORDS)
  await login(page, user.email)
  await expect(page.locator('.flashcard')).toBeVisible()

  await context.setOffline(true)
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Xem đáp án', exact: true }).click()
    await page.getByRole('button', { name: /^Tốt/ }).click()
    await page.waitForTimeout(200)
  }
  // Chưa có gì lên máy chủ; app báo đang giữ 2 kết quả.
  await expect(page.getByText(/2 kết quả học chờ đồng bộ/)).toBeVisible()
  expect(await reviewsOf(user.id)).toBe(0)
  await expect(page.getByText(/Hôm nay · 2\/\d+/)).toBeVisible()

  await context.setOffline(false)
  await expect.poll(() => reviewsOf(user.id), { timeout: 20_000 }).toBe(2)
  await expect(page.getByText(/kết quả học chờ đồng bộ/)).toHaveCount(0)
  expect(
    (await sql('select count(*)::int as n from word_progress where user_id = $1 and last_reviewed_at is not null', [user.id]))[0].n,
  ).toBe(2)
})

test('mất mạng rồi ĐÓNG app: mở lại vẫn vào được, kết quả chờ không mất và đồng bộ khi có mạng', async ({ page, context }) => {
  const user = await apiRegister()
  await seedWords(user, SAMPLE_WORDS)
  await login(page, user.email)
  await expect(page.locator('.flashcard')).toBeVisible()

  await context.setOffline(true)
  await page.getByRole('button', { name: 'Xem đáp án', exact: true }).click()
  await page.getByRole('button', { name: /^Tốt/ }).click()
  await expect(page.getByText(/1 kết quả học chờ đồng bộ/)).toBeVisible()

  // Đóng tab, mở tab mới khi có mạng lại (bản build không có Service Worker trong test nên không
  // tải lại trang lúc đang offline được).
  await page.close()
  await context.setOffline(false)
  const reopened = await context.newPage()
  await reopened.goto('/')
  await expect(reopened.getByRole('navigation', { name: 'Điều hướng chính' })).toBeVisible()
  await expect.poll(() => reviewsOf(user.id), { timeout: 20_000 }).toBe(1)
})

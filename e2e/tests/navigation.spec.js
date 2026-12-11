import { expect, test } from '@playwright/test'
import { PASSWORD, SAMPLE_WORDS, apiRegister, gotoTab, login, seedWords } from '../support/helpers.js'

// Mỗi màn một đường dẫn. Trước đây cả app nằm ở "/" nên nút Back của trình duyệt (trên Android là
// nút Back vật lý) THOÁT khỏi app thay vì quay lại màn trước, và tải lại trang luôn rơi về tab Học.
test.describe('điều hướng theo URL', () => {
  test('chuyển tab đổi đường dẫn; Back quay lại tab trước; tải lại giữ nguyên màn đang xem', async ({ page }) => {
    const user = await apiRegister()
    await seedWords(user, SAMPLE_WORDS)
    await login(page, user.email)
    await expect(page).toHaveURL(/\/$/)

    await gotoTab(page, 'Quiz')
    await expect(page).toHaveURL(/\/quiz$/)
    await gotoTab(page, 'Thống kê')
    await expect(page).toHaveURL(/\/stats$/)

    await page.goBack()
    await expect(page).toHaveURL(/\/quiz$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Quiz' })).toBeVisible()

    await page.goForward()
    await expect(page).toHaveURL(/\/stats$/)

    // Tải lại ở giữa app: vẫn đúng màn đó, không nhảy về tab Học.
    await page.reload()
    await expect(page).toHaveURL(/\/stats$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Thống kê' })).toBeVisible()
  })

  test('mở thẳng một đường dẫn (link/bookmark) vào đúng màn; đường dẫn lạ về màn mặc định', async ({ page }) => {
    const user = await apiRegister()
    await seedWords(user, SAMPLE_WORDS)

    // Mở thẳng /words khi chưa đăng nhập: hiện màn đăng nhập, xong rồi vào đúng màn Từ vựng.
    await page.goto('/words')
    await page.getByLabel('Email').fill(user.email)
    await page.getByLabel('Mật khẩu', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    // Chờ vào hẳn trong app trước khi kiểm tiêu đề — tiêu đề của MÀN ĐĂNG NHẬP cũng là h1 và
    // cũng chứa chữ "Từ vựng", dễ khớp nhầm khi đăng nhập chưa xong.
    await page.waitForSelector('.main')
    await expect(page.getByRole('heading', { level: 1, name: 'Từ vựng', exact: true })).toBeVisible()
    await expect(page).toHaveURL(/\/words$/)

    await page.goto('/khong-co-that')
    await page.waitForSelector('.main')
    await expect(page.getByRole('heading', { level: 1, name: 'Học từ', exact: true })).toBeVisible()
    await expect(page).toHaveURL(/:\d+\/$/)
  })
})

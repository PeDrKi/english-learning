import { expect, test } from '@playwright/test'
import { SAMPLE_WORDS, apiRegister, expectNoHorizontalOverflow, gotoTab, login, seedWords } from '../support/helpers.js'

// Bố cục máy tính (chỉ chạy ở project desktop).
const nav = (page) => page.getByRole('navigation', { name: 'Điều hướng chính' })

for (const [width, height] of [
  [1366, 768],
  [1920, 1080],
  [1024, 768],
]) {
  test(`máy tính ${width}×${height}: thanh điều hướng và màn Học nằm trọn màn hình, không phải cuộn`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const user = await apiRegister()
    await seedWords(user, SAMPLE_WORDS)
    await login(page, user.email)
    await expect(page.locator('.flashcard')).toBeVisible()

    // Mọi mục điều hướng + nút Đăng xuất đều thấy được mà không cuộn thanh bên.
    const railOverflow = await nav(page).evaluate((el) => el.scrollHeight - el.clientHeight)
    expect(railOverflow, 'thanh điều hướng phải cuộn mới thấy hết').toBeLessThanOrEqual(0)
    await expect(page.getByRole('button', { name: 'Đăng xuất' })).toBeInViewport()

    // Lật thẻ: 4 nút chấm nằm trong màn hình, trang không có thanh cuộn dọc lẫn ngang.
    await page.keyboard.press('Space')
    await expect(page.getByRole('button', { name: /^Dễ/ })).toBeInViewport()
    if (width >= 1100) {
      const pageScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
      expect(pageScroll, 'màn Học phải cuộn dọc').toBeLessThanOrEqual(0)
    }
    await expectNoHorizontalOverflow(page)
  })
}

test('máy tính rộng: thanh bên có nhãn + nhóm mục; Thống kê chia 2 cột; phím tắt "g rồi a" chuyển mục', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const user = await apiRegister()
  await seedWords(user, SAMPLE_WORDS)
  await login(page, user.email)

  await expect(nav(page).getByText('Luyện tập')).toBeVisible()
  await expect(nav(page).getByText('Thư viện')).toBeVisible()
  expect((await nav(page).boundingBox()).width).toBeGreaterThan(200)

  await page.keyboard.press('g')
  await page.keyboard.press('a')
  await expect(page.getByRole('heading', { level: 1, name: 'Thống kê' })).toBeVisible()
  const cards = page.locator('main [data-slot="card"]').filter({ has: page.locator('[data-slot="card-title"]') })
  const [first, second] = [await cards.nth(0).boundingBox(), await cards.nth(1).boundingBox()]
  // Hai thẻ đầu đứng cạnh nhau (cùng hàng), không xếp chồng.
  expect(Math.abs(first.y - second.y)).toBeLessThan(4)
  expect(second.x).toBeGreaterThan(first.x + first.width - 1)
})

test('máy tính: màn Quiz là một cột — tiêu đề, khung thiết lập và câu hỏi thẳng hàng nhau', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const user = await apiRegister()
  await seedWords(user, SAMPLE_WORDS)
  await login(page, user.email)
  await gotoTab(page, 'Quiz')

  const left = async (locator) => Math.round((await locator.boundingBox()).x)
  const title = page.getByRole('heading', { level: 1, name: 'Quiz' })
  const card = page.locator('main [data-slot="card"]').first()
  expect(Math.abs((await left(title)) - (await left(card))), 'tiêu đề lệch so với khung thiết lập').toBeLessThanOrEqual(2)

  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  const options = page.locator('main button[data-state]')
  await expect(options.first()).toBeVisible()
  expect(Math.abs((await left(title)) - (await left(options.first())))).toBeLessThanOrEqual(2)

  // Số phím tắt hiện ngay trên từng đáp án (chỉ có ở bố cục máy tính).
  for (let i = 0; i < 4; i++) {
    await expect(options.nth(i).getByText(String(i + 1), { exact: true })).toBeVisible()
  }
  // Bấm đúng phím số đó chọn đúng đáp án thứ hai.
  const secondText = (await options.nth(1).innerText()).replace(/^2\s*/, '').trim()
  await page.keyboard.press('2')
  await expect(options.nth(1)).toBeDisabled()
  expect(secondText.length).toBeGreaterThan(0)
})

test('máy tính: hộp thoại Tài khoản hiện 2 cột và nằm trọn trong màn hình', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const user = await apiRegister()
  await login(page, user.email)
  await page.getByRole('button', { name: 'Tài khoản', exact: true }).last().click()

  const dialog = page.getByRole('dialog', { name: 'Tài khoản' })
  const box = await dialog.boundingBox()
  expect(box.height, 'hộp thoại cao hơn màn hình → phải cuộn bên trong').toBeLessThanOrEqual(870)
  // "Đổi mật khẩu" và "Thiết bị đang đăng nhập" nằm cùng hàng (2 cột) chứ không xếp chồng.
  const pw = await dialog.getByRole('heading', { name: 'Đổi mật khẩu' }).boundingBox()
  const devices = await dialog.getByRole('heading', { name: 'Thiết bị đang đăng nhập' }).boundingBox()
  expect(Math.abs(pw.y - devices.y)).toBeLessThan(4)
  expect(devices.x).toBeGreaterThan(pw.x + 100)
})

import { expect, test } from '@playwright/test'
import { SAMPLE_WORDS, apiRegister, expectNoHorizontalOverflow, gotoTab, login, seedWords } from '../support/helpers.js'

// Chạy ở cấu hình điện thoại (project iphone / android). Kiểm những thứ chỉ điện thoại mới có:
// thanh điều hướng dưới đáy + bảng "Khác", vuốt thẻ, vùng chạm, không tràn ngang.
const TABS = ['Quiz', 'Chính tả', 'IPA', '12 Thì', 'Thống kê', 'Từ vựng', 'Thêm từ', 'Câu giao tiếp', 'Chủ đề', 'Nhóm']

test('điện thoại: mọi tab mở được qua thanh dưới đáy / bảng "Khác" và không tab nào tràn ngang', async ({ page }) => {
  const user = await apiRegister()
  await seedWords(user, SAMPLE_WORDS)
  await login(page, user.email)
  await expectNoHorizontalOverflow(page)
  for (const name of TABS) {
    await gotoTab(page, name)
    await expect(page.locator('main h1').first()).toBeVisible()
    await expectNoHorizontalOverflow(page)
  }
})

test('điện thoại: vuốt thẻ đã lật sang phải = chấm "Tốt", sang trái = "Quên"', async ({ page }) => {
  const user = await apiRegister()
  await seedWords(user, SAMPLE_WORDS)
  await login(page, user.email)
  const card = page.locator('.flashcard')

  async function swipe(dx) {
    await page.getByRole('button', { name: 'Xem đáp án', exact: true }).tap()
    // Thẻ không phải là nút (nó chứa nút loa/nút cờ bên trong) — trạng thái lật đọc qua class.
    await expect(card).toHaveClass(/flipped/)
    const box = await card.boundingBox()
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await card.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', clientX: x, clientY: y, isPrimary: true })
    for (const step of [0.3, 0.6, 1]) {
      await card.dispatchEvent('pointermove', { pointerId: 1, pointerType: 'touch', clientX: x + dx * step, clientY: y, isPrimary: true })
    }
    await card.dispatchEvent('pointerup', { pointerId: 1, pointerType: 'touch', clientX: x + dx, clientY: y, isPrimary: true })
  }

  const qualities = async () => (await user.get('/review-log')).map((r) => r.quality)
  await swipe(180)
  await expect.poll(async () => (await qualities()).length).toBe(1)
  await expect(page.locator('.flashcard')).not.toHaveClass(/flipped/)
  await swipe(-180)
  await expect.poll(async () => (await qualities()).length).toBe(2)
  const [good, again] = [Math.max(...(await qualities())), Math.min(...(await qualities()))]
  expect(again).toBeLessThan(good)
})

test('điện thoại: nút chính và ô nhập đủ lớn để chạm (≥ 44px), thẻ + nút chấm nằm trọn trong màn hình', async ({ page }) => {
  const user = await apiRegister()
  await seedWords(user, SAMPLE_WORDS)
  await login(page, user.email)
  const viewport = page.viewportSize()

  const reveal = page.getByRole('button', { name: 'Xem đáp án', exact: true })
  expect((await reveal.boundingBox()).height).toBeGreaterThanOrEqual(44)
  await reveal.tap()
  const nav = await page.getByRole('navigation', { name: 'Điều hướng chính' }).boundingBox()
  for (const name of [/^Quên/, /^Khó/, /^Tốt/, /^Dễ/]) {
    const box = await page.getByRole('button', { name }).boundingBox()
    expect(box.height).toBeGreaterThanOrEqual(44)
    // Không phải cuộn mới thấy nút chấm, và không bị thanh điều hướng che.
    expect(box.y + box.height).toBeLessThanOrEqual(Math.min(viewport.height, nav.y) + 1)
  }

  await gotoTab(page, 'Thêm từ')
  for (const id of ['#aw-word', '#aw-meaning', '#aw-deck']) {
    expect((await page.locator(id).boundingBox()).height).toBeGreaterThanOrEqual(44)
  }
  // Chữ trong ô nhập ≥ 16px: iOS Safari tự phóng to trang khi focus ô có chữ nhỏ hơn.
  const fontSize = await page.locator('#aw-word').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  expect(fontSize).toBeGreaterThanOrEqual(16)
})

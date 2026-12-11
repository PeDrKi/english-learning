import { expect, test } from '@playwright/test'
import { SAMPLE_WORDS, apiRegister, gotoTab, login, seedWords, sql, uniqueEmail } from '../support/helpers.js'

const nav = (page) => page.getByRole('navigation', { name: 'Điều hướng chính' })

test.describe('Quản trị (super admin)', () => {
  test('người dùng thường không có tab Quản trị và bị máy chủ từ chối', async ({ page }) => {
    const user = await apiRegister()
    await login(page, user.email)
    await expect(nav(page).getByRole('button', { name: 'Quản trị', exact: true })).toHaveCount(0)
    await expect(user.get('/admin/overview')).rejects.toThrow(/403/)
  })

  test('dashboard hiện số liệu KHỚP database thật; đổi khoảng ngày vẫn tải được', async ({ page }) => {
    const admin = await apiRegister(uniqueEmail('super'))
    await sql("update users set role = 'super_admin' where id = $1", [admin.id])
    const learner = await apiRegister()
    await seedWords(learner, SAMPLE_WORDS)
    await sql('insert into review_log (user_id, quality) values ($1, 4), ($1, 3), ($1, 5)', [learner.id])

    await login(page, admin.email)
    await gotoTab(page, 'Quản trị')
    const [{ users, words, reviews }] = await sql(`select
      (select count(*)::int from users) as users,
      (select count(*)::int from words) as words,
      (select count(*)::int from review_log where reviewed_at >= date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh') as reviews`)
    const stat = (label) =>
      page.locator('[data-slot="card"]').filter({ hasText: label }).locator('[data-slot="stat-value"]')
    const vi = (n) => n.toLocaleString('vi-VN')
    await expect(stat('Tài khoản')).toHaveText(vi(users))
    await expect(stat('Từ vựng')).toHaveText(vi(words))
    await expect(stat('Lượt ôn hôm nay')).toHaveText(vi(reviews))
    await expect(page.getByRole('heading', { name: 'Lượt ôn mỗi ngày' })).toBeVisible()
    // Biểu đồ thật sự được vẽ (recharts tải theo yêu cầu).
    await expect(page.locator('.recharts-surface').first()).toBeVisible()

    await page.getByRole('button', { name: '90 ngày' }).click()
    await expect(page.getByRole('button', { name: '90 ngày' })).toHaveAttribute('aria-pressed', 'true')
    await expect(stat('Tài khoản')).toHaveText(vi(users))
  })

  test('khoá tài khoản: người bị khoá bị văng khỏi app và không đăng nhập lại được; mở khoá thì vào lại', async ({ page, browser }) => {
    const admin = await apiRegister(uniqueEmail('super'))
    await sql("update users set role = 'super_admin' where id = $1", [admin.id])
    const target = await apiRegister(uniqueEmail('target'))

    const targetCtx = await browser.newContext()
    const targetPage = await targetCtx.newPage()
    await login(targetPage, target.email)

    await login(page, admin.email)
    await gotoTab(page, 'Quản trị')
    await page.getByRole('tab', { name: 'Tài khoản' }).click()
    await page.getByLabel('Tìm theo email').fill(target.email)
    const row = page.locator('main').getByRole('listitem').filter({ hasText: target.email })
    await row.getByRole('button', { name: 'Khoá', exact: true }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: /Khoá/ }).click()
    await expect(row.getByText('Đã khoá')).toBeVisible()
    expect((await sql('select disabled_at from users where id = $1', [target.id]))[0].disabled_at).not.toBeNull()

    // Người bị khoá: thao tác kế tiếp cần máy chủ → về màn đăng nhập.
    await targetPage.reload()
    await expect(targetPage.getByRole('tab', { name: 'Đăng nhập' })).toBeVisible()
    await targetPage.getByLabel('Email').fill(target.email)
    await targetPage.getByLabel('Mật khẩu', { exact: true }).fill('matkhau-e2e-123')
    await targetPage.locator('form').getByRole('button', { name: 'Đăng nhập' }).click()
    await expect(targetPage.getByRole('alert')).toContainText(/khoá/)

    await row.getByRole('button', { name: 'Mở khoá' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: /Mở khoá/ }).click()
    await expect(row.getByText('Đã khoá')).toHaveCount(0)
    await targetPage.locator('form').getByRole('button', { name: 'Đăng nhập' }).click()
    await expect(nav(targetPage)).toBeVisible()
    await targetCtx.close()
  })
})

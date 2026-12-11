import { expect, test } from '@playwright/test'
import { PASSWORD, apiRegister, latestResetLink, login, sql, uniqueEmail } from '../support/helpers.js'

const nav = (page) => page.getByRole('navigation', { name: 'Điều hướng chính' })
const submit = (page, name) => page.locator('form').getByRole('button', { name })

test.describe('Tài khoản', () => {
  test('đăng ký → vào app (màn chào mừng); tải lại trang vẫn đăng nhập; đăng xuất về màn đăng nhập', async ({ page }) => {
    const email = uniqueEmail('signup')
    await page.goto('/')
    await page.getByRole('tab', { name: 'Đăng ký' }).click()
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Mật khẩu', { exact: true }).fill(PASSWORD)
    await submit(page, 'Tạo tài khoản').click()

    await expect(page.getByRole('heading', { name: /Chào mừng/ })).toBeVisible()
    expect(await sql('select role from users where email = $1', [email])).toEqual([{ role: 'user' }])

    // Phiên nằm trong cookie httpOnly: tải lại trang không phải đăng nhập lại.
    await page.reload()
    await expect(nav(page)).toBeVisible()

    await page.getByRole('button', { name: 'Đăng xuất' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Đăng xuất' }).click()
    await expect(page.getByRole('tab', { name: 'Đăng nhập' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('tab', { name: 'Đăng nhập' })).toBeVisible()
  })

  test('sai mật khẩu → báo lỗi, không vào app; đúng mật khẩu → vào', async ({ page }) => {
    const user = await apiRegister()
    await page.goto('/')
    await page.getByLabel('Email').fill(user.email)
    await page.getByLabel('Mật khẩu', { exact: true }).fill('sai-mat-khau')
    await submit(page, 'Đăng nhập').click()
    await expect(page.getByRole('alert')).toContainText('Sai email hoặc mật khẩu')
    await expect(nav(page)).toHaveCount(0)

    await page.getByLabel('Mật khẩu', { exact: true }).fill(PASSWORD)
    await submit(page, 'Đăng nhập').click()
    await expect(nav(page)).toBeVisible()
  })

  test('đăng ký bằng email đã có → báo lỗi rõ ràng', async ({ page }) => {
    const user = await apiRegister()
    await page.goto('/')
    await page.getByRole('tab', { name: 'Đăng ký' }).click()
    await page.getByLabel('Email').fill(user.email)
    await page.getByLabel('Mật khẩu', { exact: true }).fill(PASSWORD)
    await submit(page, 'Tạo tài khoản').click()
    await expect(page.getByRole('alert')).not.toBeEmpty()
    await expect(nav(page)).toHaveCount(0)
  })

  test('quên mật khẩu: nhận liên kết qua email → đặt mật khẩu mới → mật khẩu cũ hết dùng được', async ({ page }) => {
    const user = await apiRegister(uniqueEmail('reset'))
    await page.goto('/')
    await page.getByRole('button', { name: 'Quên mật khẩu?' }).click()
    await page.getByLabel('Email').fill(user.email)
    await submit(page, 'Gửi liên kết đặt lại').click()
    await expect(page.getByText(/bạn sẽ nhận được link đặt lại mật khẩu/)).toBeVisible()

    const link = await latestResetLink(user.email)
    await page.goto(link)
    const newPassword = 'mat-khau-moi-456'
    await page.getByLabel('Mật khẩu mới', { exact: true }).fill(newPassword)
    await page.getByLabel('Nhập lại mật khẩu').fill(newPassword)
    await page.getByRole('button', { name: 'Lưu mật khẩu mới' }).click()
    await expect(page.getByText(/Đã đổi mật khẩu thành công/)).toBeVisible()

    // Liên kết chỉ dùng 1 lần.
    expect(
      await sql(
        'select count(*)::int as n from password_reset_tokens t join users u on u.id = t.user_id where u.email = $1 and t.used_at is null',
        [user.email],
      ),
    ).toEqual([{ n: 0 }])

    await page.context().clearCookies()
    await page.goto('/')
    await page.getByLabel('Email').fill(user.email)
    await page.getByLabel('Mật khẩu', { exact: true }).fill(PASSWORD)
    await submit(page, 'Đăng nhập').click()
    await expect(page.getByRole('alert')).toContainText('Sai email hoặc mật khẩu')
    await login(page, user.email, newPassword)
  })

  test('đổi sang tiếng Anh ở màn đăng nhập: giao diện, lỗi từ máy chủ và lựa chọn đều theo tiếng Anh', async ({ page }) => {
    const user = await apiRegister()
    await page.goto('/')
    await page.getByRole('button', { name: /Đổi ngôn ngữ/ }).click()
    await expect(page.getByRole('tab', { name: 'Sign in' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    await page.getByLabel('Email').fill(user.email)
    await page.getByLabel('Password', { exact: true }).fill('wrong-password')
    await page.locator('form').getByRole('button', { name: 'Sign in' }).click()
    // Backend trả câu tiếng Việt; frontend phải dịch theo mã lỗi.
    await expect(page.getByRole('alert')).toHaveText('Incorrect email or password.')

    await page.reload()
    await expect(page.getByRole('tab', { name: 'Sign in' })).toBeVisible()
    await page.getByLabel('Email').fill(user.email)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.locator('form').getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
  })
})

// Bản dịch tiếng Anh là chunk tải riêng (xem tuvung-react/src/i18n/index.js). Unit test nạp sẵn
// nên không chạm tới đường tải thật — test này kiểm đúng đường đó trên trình duyệt thật: đổi
// ngôn ngữ (tải chunk giữa phiên) và mở lại trang với lựa chọn đã lưu (tải chunk lúc khởi động).
test('đổi ngôn ngữ sang tiếng Anh: tải được bản dịch và nhớ sau khi tải lại trang', async ({ page }) => {
  // Chỉ theo dõi tài nguyên tĩnh (/assets/...) — các lời gọi API trả 401 lúc chưa đăng nhập là
  // bình thường, không phải lỗi tải chunk.
  const failed = []
  const isAsset = (url) => url.includes('/assets/')
  page.on('requestfailed', (r) => isAsset(r.url()) && failed.push(r.url()))
  page.on('response', (r) => {
    if (r.status() >= 400 && isAsset(r.url())) failed.push(`${r.status()} ${r.url()}`)
  })

  await page.goto('/')
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Đổi ngôn ngữ/ }).click()

  await expect(page.getByLabel('Password', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Change language/ })).toBeVisible()

  await page.reload()
  // Mở lại trang: phải ra tiếng Anh ngay, không nhấp nháy qua tiếng Việt.
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible()
  expect(failed).toEqual([])
})

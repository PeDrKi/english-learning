import fs from 'node:fs'
import { expect } from '@playwright/test'
import pg from 'pg'
import { API_LOG, API_URL, DATABASE_URL, PASSWORD } from './env.js'

export { PASSWORD }

let counter = 0
// Email riêng cho mỗi lần gọi → các test không đụng dữ liệu của nhau dù chung database.
export const uniqueEmail = (prefix = 'user') =>
  `${prefix}-${Date.now().toString(36)}-${process.pid}-${counter++}@e2e.test`

// ---- Truy vấn thẳng database (để kiểm tra dữ liệu thật sự đã lưu, và việc chỉ làm được bằng SQL
// như gán super admin). ----
export async function sql(text, params = []) {
  const client = new pg.Client({ connectionString: DATABASE_URL })
  await client.connect()
  try {
    return (await client.query(text, params)).rows
  } finally {
    await client.end()
  }
}

// ---- Gọi API trực tiếp để DỰNG dữ liệu nhanh (phần đang được test thì thao tác qua giao diện). ----
export async function apiRegister(email = uniqueEmail()) {
  const res = await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  })
  if (res.status !== 201) throw new Error(`Không đăng ký được ${email}: ${res.status} ${await res.text()}`)
  const body = await res.json()
  const call = async (method, path, data) => {
    const r = await fetch(`${API_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${body.access_token}` },
      body: data === undefined ? undefined : JSON.stringify(data),
    })
    const text = await r.text()
    if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${text}`)
    return text ? JSON.parse(text) : null
  }
  return { id: body.user.id, email, post: (p, d) => call('POST', p, d), get: (p) => call('GET', p) }
}

export async function seedWords(user, words, deckName = 'Bộ từ e2e') {
  const deck = await user.post('/decks', { name: deckName })
  for (const [word, meaning] of words) await user.post('/words', { word, meaning, deck_id: deck.id })
  return deck
}

export const SAMPLE_WORDS = [
  ['resilient', 'kiên cường'],
  ['meticulous', 'tỉ mỉ'],
  ['ubiquitous', 'có mặt khắp nơi'],
  ['mitigate', 'giảm nhẹ'],
  ['leverage', 'tận dụng'],
]

// ---- Thao tác giao diện dùng lại ----
export async function login(page, email, password = PASSWORD) {
  await page.goto('/')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password)
  await page.locator('form').getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toBeVisible()
}

// Chuyển tab: trên điện thoại các mục phụ nằm trong bảng "Khác".
export async function gotoTab(page, name) {
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' })
  // Chờ app tải xong (thanh điều hướng có nút "Học") rồi mới xét tab có đang hiện không.
  await expect(nav.getByRole('button', { name: 'Học', exact: true })).toBeVisible()
  const tab = nav.getByRole('button', { name, exact: true })
  if (!(await tab.isVisible())) await nav.getByRole('button', { name: 'Khác', exact: true }).click()
  await tab.click()
}

// Email đặt lại mật khẩu được backend in ra log (MAIL_DRIVER=console) → lấy liên kết mới nhất gửi tới `email`.
export async function latestResetLink(email) {
  await expect
    .poll(() => fs.readFileSync(API_LOG, 'utf8').includes(`[mail] Tới: ${email}`), { timeout: 5_000 })
    .toBe(true)
  const log = fs.readFileSync(API_LOG, 'utf8')
  const mail = log.slice(log.lastIndexOf(`[mail] Tới: ${email}`))
  const link = mail.match(/https?:\/\/\S+/)
  if (!link) throw new Error('Không thấy liên kết trong email đặt lại mật khẩu')
  return link[0]
}

// Không có thanh cuộn ngang: nội dung không tràn khỏi màn hình.
export async function expectNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, 'trang bị tràn ngang').toBeLessThanOrEqual(1)
}

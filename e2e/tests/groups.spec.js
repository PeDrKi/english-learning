import { expect, test } from '@playwright/test'
import { apiRegister, gotoTab, login, sql } from '../support/helpers.js'

test('nhóm: A tạo nhóm + chủ đề chung, B tham gia bằng mã mời và thấy chủ đề; A thấy B trong danh sách', async ({ browser }) => {
  const alice = await apiRegister()
  const bob = await apiRegister()
  const ctxA = await browser.newContext()
  const ctxB = await browser.newContext()
  const a = await ctxA.newPage()
  const b = await ctxB.newPage()

  await login(a, alice.email)
  await gotoTab(a, 'Nhóm')
  await a.getByPlaceholder(/Tên nhóm/).fill('Lớp e2e')
  await a.getByRole('button', { name: 'Tạo', exact: true }).click()
  await expect(a.getByRole('heading', { name: 'Lớp e2e' })).toBeVisible()
  const [{ invite_code: code, id: groupId }] = await sql('select id, invite_code from groups where created_by = $1', [alice.id])
  await expect(a.locator('main code', { hasText: code })).toBeVisible()

  await a.getByPlaceholder(/Tên chủ đề mới/).fill('Buổi 1')
  await a.getByRole('button', { name: 'Tạo chủ đề' }).click()
  await expect.poll(() => sql('select name from decks where group_id = $1', [groupId])).toEqual([{ name: 'Buổi 1' }])

  await login(b, bob.email)
  await gotoTab(b, 'Nhóm')
  await b.getByPlaceholder(/Nhập mã mời/).fill(code)
  await b.getByRole('button', { name: 'Tham gia' }).click()
  await expect(b.getByRole('heading', { name: 'Lớp e2e' })).toBeVisible()
  // Thành viên thường không thấy mã mời.
  await expect(b.locator('main code')).toHaveCount(0)
  await gotoTab(b, 'Chủ đề')
  await expect(b.locator('main').getByRole('listitem').filter({ hasText: 'Buổi 1' })).toBeVisible()

  await a.reload()
  await gotoTab(a, 'Nhóm')
  await expect(a.getByText(bob.email)).toBeVisible()
  expect(await sql('select role from group_members where group_id = $1 order by role', [groupId])).toEqual([
    { role: 'admin' },
    { role: 'member' },
  ])
  await ctxA.close()
  await ctxB.close()
})

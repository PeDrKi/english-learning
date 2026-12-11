import { expect, test } from '@playwright/test'
import {
  SAMPLE_WORDS,
  apiRegister,
  expectNoHorizontalOverflow,
  gotoTab,
  login,
  seedWords,
  sql,
} from '../support/helpers.js'

const reviewsOf = async (userId) =>
  (await sql('select count(*)::int as n from review_log where user_id = $1', [userId]))[0].n

test.describe('Thêm từ và học', () => {
  test('tạo chủ đề, thêm 1 từ bằng form, thêm hàng loạt → từ nằm trong database và hiện ở danh sách', async ({ page }) => {
    const user = await apiRegister()
    await login(page, user.email)

    await gotoTab(page, 'Chủ đề')
    await page.getByPlaceholder(/Tên chủ đề mới/).fill('Công việc')
    await page.getByRole('button', { name: 'Tạo', exact: true }).click()
    await expect(page.locator('main').getByRole('listitem').filter({ hasText: 'Công việc' })).toBeVisible()

    await gotoTab(page, 'Thêm từ')
    await page.locator('#aw-word').fill('resilient')
    await page.locator('#aw-meaning').fill('kiên cường')
    await page.locator('#aw-deck').selectOption({ label: 'Công việc' })
    await page.getByRole('button', { name: /^Lưu/ }).click()
    await expect.poll(() => sql('select word from words where user_id = $1', [user.id])).toEqual([{ word: 'resilient' }])

    await page.getByRole('tab', { name: 'Hàng loạt' }).click()
    await page.getByLabel(/Danh sách từ/).fill('meticulous - tỉ mỉ\nubiquitous: có mặt khắp nơi\ndòng hỏng không có nghĩa')
    await expect(page.getByText('2 từ hợp lệ')).toBeVisible()
    await page.getByRole('button', { name: 'Lưu 2 từ' }).click()
    await expect
      .poll(async () => (await sql('select word from words where user_id = $1 order by word', [user.id])).map((r) => r.word))
      .toEqual(['meticulous', 'resilient', 'ubiquitous'])

    await gotoTab(page, 'Từ vựng')
    await expect(page.getByText('3 từ đã lưu')).toBeVisible()
    await page.getByLabel('Tìm từ, nghĩa hoặc nhãn').fill('tỉ mỉ')
    await expect(page.locator('main').getByRole('listitem').filter({ hasText: 'meticulous' })).toBeVisible()
    await expect(page.locator('main').getByRole('listitem').filter({ hasText: 'resilient' })).toHaveCount(0)
    await expectNoHorizontalOverflow(page)
  })

  test('học 1 phiên: lật thẻ, chấm điểm → tiến trình lưu trên máy chủ, tải lại trang vẫn còn', async ({ page }) => {
    const user = await apiRegister()
    await seedWords(user, SAMPLE_WORDS)
    await login(page, user.email)

    const card = page.locator('.flashcard')
    await expect(card).toBeVisible()
    await expectNoHorizontalOverflow(page)

    // Thẻ 1: bấm nút "Xem đáp án" rồi chấm "Tốt". Thẻ không phải là nút (nó chứa nút loa/nút cờ
    // bên trong — xem StudyPanel.jsx), nên trạng thái lật đọc qua class, không qua aria-pressed.
    await page.getByRole('button', { name: 'Xem đáp án', exact: true }).click()
    await expect(card).toHaveClass(/flipped/)
    await page.getByRole('button', { name: /^Tốt/ }).click()
    await expect(page.locator('.flashcard')).not.toHaveClass(/flipped/)
    await expect.poll(() => reviewsOf(user.id)).toBe(1)

    // Thẻ 2: chạm thẳng vào thẻ để lật rồi chấm "Dễ".
    await card.click()
    await page.getByRole('button', { name: /^Dễ/ }).click()
    await expect.poll(() => reviewsOf(user.id)).toBe(2)

    await expect(page.getByText(/Hôm nay · 2\/\d+/)).toBeVisible()
    const scheduled = await sql(
      `select count(*)::int as n from word_progress where user_id = $1 and last_reviewed_at is not null`,
      [user.id],
    )
    expect(scheduled[0].n).toBe(2)

    await page.reload()
    await expect(page.getByText(/Hôm nay · 2\/\d+/)).toBeVisible()
  })

  test('học hết phiên → màn "Hoàn thành phiên học" với đúng số lượt', async ({ page }) => {
    const user = await apiRegister()
    await seedWords(user, SAMPLE_WORDS.slice(0, 3))
    await user.post('/decks', { name: 'rỗng' })
    await login(page, user.email)

    for (let i = 0; i < 12; i++) {
      if (await page.getByRole('heading', { name: 'Hoàn thành phiên học!' }).isVisible()) break
      await page.getByRole('button', { name: 'Xem đáp án', exact: true }).click()
      await page.getByRole('button', { name: /^Tốt/ }).click()
      await page.waitForTimeout(150)
    }
    await expect(page.getByRole('heading', { name: 'Hoàn thành phiên học!' })).toBeVisible()
    const reviewed = await reviewsOf(user.id)
    await expect(page.getByText(`Đã ôn ${reviewed} lượt`)).toBeVisible()
    await expectNoHorizontalOverflow(page)
  })

  test('quiz: trả lời hết các câu → ra điểm; thống kê ghi nhận hoạt động', async ({ page }) => {
    const user = await apiRegister()
    await seedWords(user, SAMPLE_WORDS)
    await login(page, user.email)

    await gotoTab(page, 'Quiz')
    await page.getByRole('button', { name: 'Bắt đầu' }).click()
    for (let i = 0; i < 5; i++) {
      await page.locator('main button[data-state="idle"]').first().click()
      await page.getByRole('button', { name: /Câu tiếp|Xem kết quả/ }).click()
    }
    await expect(page.getByText(/\d\/5/)).toBeVisible()
    await expect(page.getByText(/% chính xác/)).toBeVisible()

    await gotoTab(page, 'Thống kê')
    await expect(page.getByText('tổng số từ')).toBeVisible()
    await expectNoHorizontalOverflow(page)
  })

  // Chuỗi ngày học và biểu đồ hoạt động đọc từ GET /review-log/daily — máy chủ gộp theo ngày,
  // cắt ngày theo múi giờ trình duyệt gửi lên. Test đơn vị dùng số liệu dựng sẵn nên không chạm
  // tới đường đó; đây là chỗ duy nhất kiểm nó với PostgreSQL thật.
  test('học xong 1 phiên → Thống kê hiện chuỗi 1 ngày và biểu đồ có lượt ôn của hôm nay', async ({ page }) => {
    const user = await apiRegister()
    await seedWords(user, SAMPLE_WORDS)
    await login(page, user.email)

    for (let i = 0; i < 3; i++) {
      await page.locator('.flashcard').click()
      await page.getByRole('button', { name: /^Tốt/ }).click()
    }
    expect(await reviewsOf(user.id)).toBe(3)

    await gotoTab(page, 'Thống kê')
    const streakCard = page.locator('[data-slot="card"]').filter({ hasText: 'ngày liên tục' })
    await expect(streakCard.locator('[data-slot="stat-value"]')).toHaveText('1')
    await expect(page.getByText('Hoạt động 7 ngày qua')).toBeVisible()
    // Cột cuối cùng của biểu đồ là hôm nay — phải mang đúng 3 lượt vừa ôn.
    await expect(page.locator('.activity-col').last().locator('.activity-count')).toHaveText('3')
  })
})

test.describe('Quiz: xem lại câu sai', () => {
  const MEANINGS = new Map(SAMPLE_WORDS)

  // Trả lời SAI có chủ đích: đọc từ đang được hỏi, rồi bấm lựa chọn nào KHÔNG phải nghĩa đúng
  // của nó. Không thể dựa vào thứ tự lựa chọn vì thứ tự bị xáo trộn mỗi câu.
  async function answerWrong(page) {
    // div.font-serif (không phải .font-serif chung) — tiêu đề trang cũng là font-serif nhưng là <h1>.
    const word = (await page.locator('main div.font-serif').first().innerText()).trim()
    const correct = MEANINGS.get(word)
    const options = page.locator('main button[data-state="idle"]')
    const texts = await options.allInnerTexts()
    const i = texts.findIndex((t) => !t.includes(correct))
    await options.nth(i).click()
    return word
  }

  test('sai hết 5 câu → kết quả liệt kê đủ 5 từ, làm lại đúng 5 từ đó; Thống kê hiện "Hay sai nhất"', async ({
    page,
  }) => {
    const user = await apiRegister()
    await seedWords(user, SAMPLE_WORDS)
    await login(page, user.email)

    await gotoTab(page, 'Quiz')
    await page.getByRole('button', { name: 'Bắt đầu' }).click()
    const asked = []
    for (let i = 0; i < 5; i++) {
      asked.push(await answerWrong(page))
      await page.getByRole('button', { name: /Câu tiếp|Xem kết quả/ }).click()
    }

    await expect(page.getByText('0/5')).toBeVisible()
    await expect(page.getByRole('heading', { name: '5 từ cần xem lại' })).toBeVisible()
    for (const word of asked) {
      await expect(page.getByText(`Đáp án đúng: ${MEANINGS.get(word)}`)).toBeVisible()
    }
    await expectNoHorizontalOverflow(page)

    await page.getByRole('button', { name: 'Làm lại 5 từ này' }).click()
    await expect(page.getByText('Câu 1 / 5')).toBeVisible()
    // Dù chỉ hỏi lại 5 từ sai, mỗi câu vẫn phải có đủ 4 lựa chọn.
    await expect(page.locator('main button[data-state="idle"]')).toHaveCount(4)

    await gotoTab(page, 'Thống kê')
    await expect(page.getByText('Hay sai nhất')).toBeVisible()
    await expect(page.getByText(/sai \d+\/\d+ lần/).first()).toBeVisible()
  })
})

// Câu giao tiếp học được như từ vựng (migration 006): có tiến trình SRS riêng và lượt ôn vào
// chung nhật ký, nên chuỗi ngày học cũng tính. Trước đây đây chỉ là danh sách để lưu.
test.describe('Ôn câu giao tiếp', () => {
  test('thêm câu → ôn → tiến trình lưu trên máy chủ và lượt ôn vào nhật ký', async ({ page }) => {
    const user = await apiRegister()
    await login(page, user.email)

    await gotoTab(page, 'Câu giao tiếp')
    await page.getByRole('button', { name: /Thêm câu/ }).click()
    await page.getByLabel(/Câu \/ cụm từ tiếng Anh/).fill('Long time no see')
    await page.getByLabel('Nghĩa', { exact: true }).fill('Lâu quá không gặp')
    await page.getByRole('button', { name: /^Lưu/ }).click()
    await expect(page.getByText('Long time no see')).toBeVisible()

    // Câu mới đến hạn ngay → nút ôn có số đếm.
    await page.getByRole('button', { name: /Ôn tập \(1\)/ }).click()
    await expect(page.getByText('Lâu quá không gặp')).toBeVisible()
    await expect(page.getByText('Long time no see')).toBeHidden()

    await page.getByRole('button', { name: 'Xem câu' }).click()
    await expect(page.getByText('Long time no see')).toBeVisible()
    await page.getByRole('button', { name: /^Tốt/ }).click()

    await expect.poll(async () => {
      const rows = await sql(
        `select pp.repetitions, pp.interval_days
           from phrase_progress pp join phrases p on p.id = pp.phrase_id
          where pp.user_id = $1`,
        [user.id],
      )
      return rows[0]?.repetitions ?? 0
    }).toBe(1)

    // Nhật ký được ghi SAU khi lưu tiến trình → chờ bằng poll, không đọc ngay.
    await expect
      .poll(async () => {
        const rows = await sql(
          'select count(*)::int as n from review_log where user_id = $1 and phrase_id is not null',
          [user.id],
        )
        return rows[0].n
      })
      .toBe(1)

    // Hết câu đến hạn → báo rõ, không để màn trống.
    await expect(page.getByText('Xong phiên ôn câu!')).toBeVisible()
  })
})

// Đưa từ vào app nhanh: dán đoạn văn rồi chọn từ, mỗi từ kèm câu chứa nó làm ví dụ.
test('dán đoạn văn → chọn 2 từ → lưu lần lượt, câu ví dụ lấy đúng câu chứa từ', async ({ page }) => {
  const user = await apiRegister()
  await login(page, user.email)

  await gotoTab(page, 'Thêm từ')
  await page.getByRole('tab', { name: 'Dán đoạn văn' }).click()
  await page
    .getByLabel(/Dán đoạn tiếng Anh/)
    .fill('The company must mitigate the risk. Our team stayed resilient all week.')

  await page.getByRole('button', { name: 'mitigate', exact: true }).click()
  await page.getByRole('button', { name: 'resilient', exact: true }).click()
  await page.getByRole('button', { name: /Thêm 2 từ đã chọn/ }).click()

  await expect(page.getByLabel(/Từ tiếng Anh/)).toHaveValue('mitigate')
  await page.getByLabel(/Nghĩa tiếng Việt/).fill('giảm nhẹ')
  await page.getByRole('button', { name: /Lưu từ vựng/ }).click()

  await expect(page.getByLabel(/Từ tiếng Anh/)).toHaveValue('resilient')
  await page.getByLabel(/Nghĩa tiếng Việt/).fill('kiên cường')
  await page.getByRole('button', { name: /Lưu từ vựng/ }).click()

  await expect
    .poll(async () => {
      const rows = await sql('select word, example from words where user_id = $1 order by word', [user.id])
      return rows.map((r) => `${r.word}|${r.example}`)
    })
    .toEqual([
      'mitigate|The company must mitigate the risk.',
      'resilient|Our team stayed resilient all week.',
    ])
})

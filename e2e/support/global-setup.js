// Chạy 1 lần trước cả bộ test: làm sạch database test, chạy migration, bật backend.
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import pg from 'pg'
import { API_DIR, API_LOG, API_PID, API_URL, DATABASE_URL, RUNTIME_DIR, apiEnv } from './env.js'

async function waitFor(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      // chưa lên — thử lại
    }
    if (Date.now() > deadline) throw new Error(`Backend không lên sau ${timeoutMs}ms — xem ${API_LOG}`)
    await new Promise((r) => setTimeout(r, 200))
  }
}

export default async function globalSetup() {
  const dbName = new URL(DATABASE_URL).pathname.slice(1)
  if (!/e2e|test/i.test(dbName)) {
    throw new Error(
      `Từ chối chạy: database "${dbName}" không có "e2e" hay "test" trong tên. Bộ test XOÁ SẠCH database nó dùng — ` +
        'đặt E2E_DATABASE_URL trỏ tới một database riêng cho test.',
    )
  }

  const client = new pg.Client({ connectionString: DATABASE_URL })
  try {
    await client.connect()
  } catch (err) {
    throw new Error(
      `Không kết nối được PostgreSQL ở ${DATABASE_URL.replace(/:[^:@/]*@/, ':***@')} (${err.message}). ` +
        'Tạo database test rồi đặt E2E_DATABASE_URL — xem e2e/README.md.',
    )
  }
  await client.query('drop schema public cascade; create schema public;')
  await client.end()

  const migrate = spawnSync('node', ['src/db/migrate.js'], { cwd: API_DIR, env: apiEnv(), encoding: 'utf8' })
  if (migrate.status !== 0) throw new Error(`Migration lỗi:\n${migrate.stdout}\n${migrate.stderr}`)

  fs.mkdirSync(RUNTIME_DIR, { recursive: true })
  const log = fs.openSync(API_LOG, 'w')
  const api = spawn('node', ['src/server.js'], { cwd: API_DIR, env: apiEnv(), stdio: ['ignore', log, log], detached: true })
  api.unref()
  fs.writeFileSync(API_PID, String(api.pid))
  await waitFor(`${API_URL}/health/db`, 20_000)
}

import fs from 'node:fs'
import { API_PID } from './env.js'

export default async function globalTeardown() {
  try {
    process.kill(Number(fs.readFileSync(API_PID, 'utf8')), 'SIGTERM')
  } catch {
    // backend đã tắt sẵn
  }
}

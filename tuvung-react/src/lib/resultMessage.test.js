import { describe, expect, it } from 'vitest'
import { resultMessage } from './resultMessage'

describe('resultMessage', () => {
  it('100% → thông điệp "xuất sắc"', () => {
    expect(resultMessage(100)).toMatch(/Xuất sắc/)
  })

  it('80-99% → thông điệp "rất tốt"', () => {
    expect(resultMessage(80)).toMatch(/Rất tốt/)
    expect(resultMessage(99)).toMatch(/Rất tốt/)
  })

  it('50-79% → thông điệp "ổn đấy"', () => {
    expect(resultMessage(50)).toMatch(/Ổn đấy/)
    expect(resultMessage(79)).toMatch(/Ổn đấy/)
  })

  it('dưới 50% vẫn là thông điệp trung lập/động viên, không chê bai', () => {
    const msg = resultMessage(0)
    expect(msg).toMatch(/không sao/)
    // Không được chứa các từ mang tính chê bai/tạo cảm giác thất bại.
    expect(msg.toLowerCase()).not.toMatch(/tệ|kém|thất bại|dở/)
  })
})

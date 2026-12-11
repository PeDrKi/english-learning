// Mỗi dòng 1 từ: "word - nghĩa" (cũng chấp nhận dấu : hoặc dấu phẩy hoặc Tab thay cho dấu -).
// Trả về { rows, invalidLines } — rows là các dòng hợp lệ, invalidLines là số dòng không tách được từ/nghĩa.
// Thử các dấu phân cách theo thứ tự ưu tiên — ưu tiên " - " (có khoảng trắng bao quanh) trước dấu
// "-" trơn, để không bị nhầm với gạch nối trong chính từ tiếng Anh (VD: "well-known").
const DELIMITERS_PRIORITY = [/\t/, / - /, / – /, /:/, /,/, /-/]

function findDelimiterMatch(line) {
  for (const re of DELIMITERS_PRIORITY) {
    const m = line.match(re)
    if (m) return m
  }
  return null
}

export function parseBulkText(text) {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const rows = []
  let invalidLines = 0

  for (const line of lines) {
    const match = findDelimiterMatch(line)
    if (!match) {
      invalidLines += 1
      continue
    }
    const idx = match.index
    const word = line.slice(0, idx).trim()
    const meaning = line.slice(idx + match[0].length).trim()
    if (!word || !meaning) {
      invalidLines += 1
      continue
    }
    rows.push({ word, meaning })
  }

  return { rows, invalidLines, totalLines: lines.length }
}

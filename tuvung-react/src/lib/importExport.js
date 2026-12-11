import Papa from 'papaparse'
import i18n from '../i18n'
import { exportCollocation, parseCollocationRows } from './collocations'

const EXPORT_VERSION = 1

// `collocations` (từ 2026-10): thêm vào cuối, file cũ không có mục này vẫn nhập được.
export function buildExportPayload(decks, words, collocations = []) {
  const deckMap = new Map(decks.map((d) => [d.id, d.name]))
  return {
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    decks: decks.map((d) => ({ name: d.name, color: d.color })),
    words: words.map((w) => ({
      word: w.word,
      meaning: w.meaning,
      meaning_en: w.meaning_en || '',
      example: w.example || '',
      ipa: w.ipa || '',
      audio_url: w.audio_url || '',
      deck: w.deck_id ? deckMap.get(w.deck_id) || '' : '',
      tags: (w.tags || []).join('; '),
      // Mã từ loại (noun; verb) — mã không đổi theo ngôn ngữ giao diện nên file nào cũng nhập lại được.
      pos: (w.pos || []).join('; '),
    })),
    collocations: collocations.map((c) => exportCollocation(c, deckMap)),
  }
}

export function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function exportAsJSON(decks, words, collocations = []) {
  const payload = buildExportPayload(decks, words, collocations)
  downloadFile(`tu-vung-sao-luu-${dateStamp()}.json`, JSON.stringify(payload, null, 2), 'application/json')
}

export function buildCSV(decks, words) {
  return Papa.unparse(buildExportPayload(decks, words).words, {
    columns: ['word', 'meaning', 'meaning_en', 'example', 'ipa', 'audio_url', 'deck', 'tags', 'pos'],
    // Ô bắt đầu bằng = + - @ bị Excel/Sheets coi là CÔNG THỨC. Từ trong nhóm có thể do người khác
    // gõ, nên thêm dấu ' phía trước để bảng tính hiện nguyên chữ. parseImportFile bỏ dấu này khi nhập lại.
    escapeFormulae: true,
  })
}

export function exportAsCSV(decks, words) {
  const csv = buildCSV(decks, words)
  downloadFile(`tu-vung-sao-luu-${dateStamp()}.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8') // BOM để Excel hiện đúng tiếng Việt
}

function dateStamp() {
  const d = new Date()
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
}

// Chấp nhận cả 2 dạng: mảng (từ JSON app tự xuất) hoặc chuỗi phân cách bằng dấu ; hoặc , (CSV/gõ tay).
function parseTagsField(value) {
  if (Array.isArray(value)) return value.map((t) => String(t).trim()).filter(Boolean)
  if (!value) return []
  return String(value)
    .split(/[;,]/)
    .map((t) => t.trim())
    .filter(Boolean)
}

// Giới hạn dung lượng file nhập: file app tự xuất với vài chục nghìn từ vẫn dưới mức này, còn file
// lớn hơn nhiều khả năng chọn nhầm và sẽ làm treo tab khi đọc.
export const MAX_IMPORT_BYTES = 20 * 1024 * 1024

// Bỏ dấu ' mà exportAsCSV (escapeFormulae) thêm trước ô trông như công thức.
function unescapeFormula(value) {
  const s = (value || '').trim()
  return /^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s
}

// Tên cột (word, meaning, …) và cấu trúc file sao lưu là DỮ LIỆU — cố ý KHÔNG dịch, để file xuất ở
// ngôn ngữ nào cũng nhập lại được ở ngôn ngữ khác. Chỉ thông báo lỗi là theo ngôn ngữ giao diện.
// Đọc 1 file (.json hoặc .csv) và trả về mảng rows chuẩn hoá: { word, meaning, meaning_en, example, ipa, audio_url, deck, tags, pos }
// (`pos` để nguyên dạng đọc được — importWords tự đổi tên từ loại sang mã và bỏ tên lạ)
export async function parseImportFile(file) {
  return (await parseImportBundle(file)).words
}

// Như parseImportFile nhưng đọc cả collocation (chỉ có trong file JSON; CSV là bảng từ vựng).
// → { words: [...], collocations: [...] } — collocation đã làm sạch, xem parseCollocationRows.
export function parseImportBundle(file) {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_IMPORT_BYTES) {
      reject(new Error(i18n.t('backup:errors.tooLarge', { mb: MAX_IMPORT_BYTES / 1024 / 1024 })))
      return
    }
    const reader = new FileReader()
    reader.onerror = () => reject(new Error(i18n.t('backup:errors.unreadable')))
    reader.onload = () => {
      try {
        const text = reader.result
        if (file.name.toLowerCase().endsWith('.json')) {
          const data = JSON.parse(text)
          const rows = (data.words || []).map((w) => ({
            word: (w.word || '').trim(),
            meaning: (w.meaning || '').trim(),
            meaning_en: (w.meaning_en || '').trim(),
            example: (w.example || '').trim(),
            ipa: (w.ipa || '').trim(),
            audio_url: (w.audio_url || '').trim(),
            deck: (w.deck || '').trim(),
            tags: parseTagsField(w.tags),
            pos: w.pos ?? '',
          }))
          const collocations = parseCollocationRows(data.collocations)
          // Mục không nhập được (VD loại "Mẫu động từ" đã bỏ, thiếu nghĩa…) → báo là bị bỏ qua.
          const collocationsSkipped = Array.isArray(data.collocations)
            ? data.collocations.length - collocations.length
            : 0
          resolve({ words: rows, collocations, collocationsSkipped })
        } else {
          const result = Papa.parse(text, { header: true, skipEmptyLines: true })
          const rows = result.data.map((r) => ({
            word: unescapeFormula(r.word),
            meaning: unescapeFormula(r.meaning),
            meaning_en: unescapeFormula(r.meaning_en),
            example: unescapeFormula(r.example),
            ipa: unescapeFormula(r.ipa),
            audio_url: unescapeFormula(r.audio_url),
            deck: unescapeFormula(r.deck),
            tags: parseTagsField(unescapeFormula(r.tags)),
            pos: unescapeFormula(r.pos),
          }))
          resolve({ words: rows, collocations: [] })
        }
      } catch {
        reject(new Error(i18n.t('backup:errors.invalidFormat')))
      }
    }
    reader.readAsText(file, 'utf-8')
  })
}

// Giới hạn dữ liệu — PHẢI khớp với phần kiểm tra ở backend (tuvung-api/src/modules/*/…schemas.js).
// Dùng cho maxLength của ô nhập (chặn ngay khi gõ) và để làm sạch dữ liệu khi nhập file (bỏ
// riêng dòng vượt giới hạn thay vì để BE từ chối cả lô).
export const LIMITS = {
  passwordMin: 8, // chỉ áp cho mật khẩu MỚI; đăng nhập không kiểm tra độ dài
  displayName: 40,
  word: 200,
  meaning: 1000,
  meaningEn: 1000,
  example: 2000,
  ipa: 200,
  audioUrl: 2000,
  tag: 50,
  tagsPerWord: 30,
  deckName: 100,
  deckDescription: 500,
  comment: 1000,
  chapterName: 100,
  groupName: 100,
  phrase: 500,
  phraseMeaning: 1000,
  usageContext: 2000,
  phraseExample: 2000,
  // Collocation — khớp tuvung-api/src/modules/collocations/collocations.schemas.js
  collocationHeadword: 100,
  collocationPattern: 300,
  collocationAnswer: 100,
  collocationMistake: 100,
  collocationMistakes: 10,
  patternGroup: 100,
}

// Số bản ghi tối đa mỗi lần gửi hàng loạt (BE: 1000 từ, 200 chủ đề). Dùng lô nhỏ hơn giới hạn
// để request gọn và báo tiến độ sớm hơn.
export const BULK_WORDS_CHUNK = 500
export const BULK_DECKS_CHUNK = 200

// Làm sạch nhãn theo đúng quy tắc BE: bỏ nhãn trống/quá dài, bỏ trùng (không phân biệt hoa/
// thường), tối đa LIMITS.tagsPerWord nhãn.
export function sanitizeTags(tags) {
  if (!Array.isArray(tags)) return []
  const seen = new Set()
  const out = []
  for (const raw of tags) {
    if (typeof raw !== 'string') continue
    const t = raw.trim()
    const key = t.toLowerCase()
    if (!t || t.length > LIMITS.tag || seen.has(key)) continue
    seen.add(key)
    out.push(t)
    if (out.length === LIMITS.tagsPerWord) break
  }
  return out
}

// BE chỉ nhận link phát âm http(s). Khi nhập file, link dạng khác bị BỎ (để trống) thay vì để BE
// từ chối cả lô chỉ vì 1 link lạ — từ đó vẫn được nhập, chỉ mất link phát âm (app tự đọc bằng
// giọng của trình duyệt).
export function sanitizeAudioUrl(url) {
  const value = (typeof url === 'string' ? url : '').trim()
  return /^https?:\/\/\S+$/i.test(value) ? value : ''
}

// Dòng nhập từ file có nằm trong giới hạn BE không (đã trim).
export function wordRowFitsLimits(r) {
  return (
    r.word.length <= LIMITS.word &&
    r.meaning.length <= LIMITS.meaning &&
    (r.meaning_en || '').length <= LIMITS.meaningEn &&
    r.example.length <= LIMITS.example &&
    r.ipa.length <= LIMITS.ipa &&
    r.audio_url.length <= LIMITS.audioUrl
  )
}

export function chunk(list, size) {
  const out = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

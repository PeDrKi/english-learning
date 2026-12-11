// Tra cứu miễn phí qua dictionaryapi.dev — không cần API key.
// Chỉ trả IPA / audio / câu ví dụ tiếng Anh / từ loại; nghĩa tiếng Việt người dùng tự nhập.
//
// Dịch vụ này nằm ngoài tầm kiểm soát của app (miễn phí, không cam kết), nên mọi kiểu hỏng đều
// phải phân biệt được để báo người học đúng việc cần làm:
//   'not_found'   — từ điển không có từ này (404 / trả rỗng) → nhập tay.
//   'offline'     — máy đang mất mạng → nhập tay, hoặc tra lại khi có mạng.
//   'timeout'     — dịch vụ không trả lời kịp → thử lại.
//   'unavailable' — dịch vụ lỗi / quá tải / trả dữ liệu hỏng → thử lại sau hoặc nhập tay.
import { sanitizePos } from './partsOfSpeech'

export const LOOKUP_TIMEOUT_MS = 8000

export class LookupError extends Error {
  constructor(reason) {
    super(reason)
    this.name = 'LookupError'
    this.reason = reason
  }
}

export async function lookupWord(word, { timeoutMs = LOOKUP_TIMEOUT_MS } = {}) {
  // Biết chắc đang mất mạng thì báo ngay, khỏi chờ fetch hỏng.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new LookupError('offline')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let res
  try {
    res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
      signal: controller.signal,
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw new LookupError('timeout')
    // fetch chỉ ném khi không tới được máy chủ: mất mạng, DNS, bị chặn CORS khi dịch vụ sập...
    throw new LookupError(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'unavailable')
  } finally {
    clearTimeout(timer)
  }
  if (res.status === 404) throw new LookupError('not_found')
  if (!res.ok) throw new LookupError('unavailable')

  let data
  try {
    data = await res.json()
  } catch {
    throw new LookupError('unavailable') // API trả về nội dung không phải JSON hợp lệ
  }

  // API luôn trả về mảng khi tìm thấy; nếu không phải mảng hoặc rỗng thì coi như không tìm thấy,
  // thay vì để entry.phonetics ném lỗi "Cannot read properties of undefined" ở dưới.
  const entry = Array.isArray(data) ? data[0] : null
  if (!entry) throw new LookupError('not_found')

  const phonetic = (entry.phonetics || []).find((p) => p.text) || {}
  const audio = (entry.phonetics || []).find((p) => p.audio) || {}
  const meaning = (entry.meanings || [])[0]
  const def = meaning && meaning.definitions && meaning.definitions[0]

  return {
    word: entry.word || word,
    ipa: phonetic.text || '',
    // Một số mục cũ của API trả link dạng "//ssl.gstatic.com/..." (không có giao thức) — BE chỉ
    // nhận link http(s), nên bổ sung https: cho đủ.
    audioUrl: (audio.audio || '').replace(/^\/\//, 'https://'),
    example: (def && def.example) || '',
    englishDefinition: (def && def.definition) || '',
    // Từ loại gom từ MỌI mục trả về (run: 1 mục động từ, 1 mục danh từ); tên lạ bị bỏ.
    pos: sanitizePos(data.flatMap((e) => (e?.meanings || []).map((m) => m?.partOfSpeech))),
  }
}

// `lang`: giọng đọc của máy khi không có file phát âm. Mặc định Anh-Mỹ; bảng IPA dùng ký hiệu
// Anh-Anh (RP) nên truyền 'en-GB' — nếu không, bấm ô /ɒ/ "hot" sẽ nghe ra /hɑːt/ kiểu Mỹ.
export function speakWord(word, audioUrl, { lang = 'en-US' } = {}) {
  if (audioUrl) {
    new Audio(audioUrl).play().catch(() => fallbackSpeak(word, lang))
  } else {
    fallbackSpeak(word, lang)
  }
}

function fallbackSpeak(word, lang) {
  if (!('speechSynthesis' in window)) return
  const u = new SpeechSynthesisUtterance(word)
  u.lang = lang
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(u)
}

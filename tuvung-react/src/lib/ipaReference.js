import i18n from '../i18n'

// Bảng ký hiệu IPA (phiên âm quốc tế) cho tiếng Anh — theo đúng quy ước ký hiệu mà từ điển
// Cambridge/Oxford dùng, cũng chính là quy ước dictionaryapi.dev trả về ở cột `ipa` khi tra từ
// (xem `lib/dictionary.js`). Đây là dữ liệu THAM KHẢO TĨNH, không phụ thuộc bộ từ vựng của
// người dùng — mỗi ký hiệu có 1 từ tiếng Anh ví dụ chứa âm đó, dùng để hiển thị + phát âm mẫu
// (bảng tra cứu trong `IPAPanel`). Không đầy đủ 100% mọi biến thể vùng miền (VD RP vs. GenAm
// cho vài nguyên âm đôi) — mục tiêu là 1 bảng tham khảo đủ dùng cho người học, không phải tài
// liệu ngữ âm học đầy đủ.
const VOWEL_DATA = [
  { symbol: 'iː', example: 'see', kind: 'monophthong' },
  { symbol: 'ɪ', example: 'sit', kind: 'monophthong' },
  { symbol: 'e', example: 'bed', kind: 'monophthong' },
  { symbol: 'æ', example: 'cat', kind: 'monophthong' },
  { symbol: 'ɑː', example: 'car', kind: 'monophthong' },
  { symbol: 'ɒ', example: 'hot', kind: 'monophthong' },
  { symbol: 'ɔː', example: 'law', kind: 'monophthong' },
  { symbol: 'ʊ', example: 'put', kind: 'monophthong' },
  { symbol: 'uː', example: 'food', kind: 'monophthong' },
  { symbol: 'ʌ', example: 'cup', kind: 'monophthong' },
  { symbol: 'ɜː', example: 'bird', kind: 'monophthong' },
  { symbol: 'ə', example: 'about', kind: 'monophthong' },
  { symbol: 'eɪ', example: 'day', kind: 'diphthong' },
  { symbol: 'aɪ', example: 'my', kind: 'diphthong' },
  { symbol: 'ɔɪ', example: 'boy', kind: 'diphthong' },
  { symbol: 'aʊ', example: 'now', kind: 'diphthong' },
  { symbol: 'əʊ', example: 'go', kind: 'diphthong' },
  { symbol: 'ɪə', example: 'near', kind: 'diphthong' },
  { symbol: 'eə', example: 'hair', kind: 'diphthong' },
  { symbol: 'ʊə', example: 'tour', kind: 'diphthong' },
]

// `note` (phân loại nguyên âm đơn/đôi) là chữ giao diện → getter tra file dịch lúc đọc, để đổi
// ngôn ngữ là có chữ mới; dữ liệu gốc chỉ giữ `kind` không phụ thuộc ngôn ngữ.
export const IPA_VOWELS = VOWEL_DATA.map((v) => ({
  ...v,
  get note() {
    return i18n.t(`ipa:reference.kinds.${v.kind}`)
  },
}))

export const IPA_CONSONANTS = [
  { symbol: 'p', example: 'pen' },
  { symbol: 'b', example: 'bad' },
  { symbol: 't', example: 'tea' },
  { symbol: 'd', example: 'did' },
  { symbol: 'k', example: 'cat' },
  { symbol: 'ɡ', example: 'get' },
  { symbol: 'tʃ', example: 'chin' },
  { symbol: 'dʒ', example: 'June' },
  { symbol: 'f', example: 'fall' },
  { symbol: 'v', example: 'van' },
  { symbol: 'θ', example: 'thin' },
  { symbol: 'ð', example: 'this' },
  { symbol: 's', example: 'see' },
  { symbol: 'z', example: 'zoo' },
  { symbol: 'ʃ', example: 'she' },
  { symbol: 'ʒ', example: 'vision' },
  { symbol: 'h', example: 'how' },
  { symbol: 'm', example: 'man' },
  { symbol: 'n', example: 'no' },
  { symbol: 'ŋ', example: 'sing' },
  { symbol: 'l', example: 'leg' },
  { symbol: 'r', example: 'red' },
  { symbol: 'j', example: 'yes' },
  { symbol: 'w', example: 'wet' },
]

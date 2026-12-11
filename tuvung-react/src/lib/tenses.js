import i18n from '../i18n'

// Dữ liệu tĩnh cho 12 thì tiếng Anh — dùng ở tab "12 Thì" (`TensesPanel`). Mỗi thì gồm: công
// thức tổng quát (S/V/O — không gắn với từ cụ thể, để người mới học đúng QUY TẮC trước), vài
// gạch đầu dòng cách dùng ngắn gọn, dấu hiệu nhận biết thường gặp, và `example(word)` — hàm
// sinh 3 câu ví dụ THẬT (khẳng định/phủ định/nghi vấn) luôn đúng ngữ pháp với BẤT KỲ từ nào
// truyền vào, bằng cách luôn đặt từ đó làm tân ngữ trong khung câu cố định "learn the word
// "X"" (chủ ngữ "I", động từ "learn" — 1 động từ có dạng chia quy tắc, không phụ thuộc từ loại
// của "X") thay vì cố chia chính từ "X" đó (component gọi vào không biết "X" là danh từ hay
// động từ nên không thể chia đúng nếu chia thẳng "X"). Nhờ vậy ví dụ luôn lấy được đúng từ
// trong bộ từ vựng của người dùng (`TensesPanel` truyền `w.word` vào) mà không bao giờ sai ngữ
// pháp, dù từ đó là danh từ, tính từ hay bất cứ loại từ gì.
//
// Phần KHÔNG phụ thuộc ngôn ngữ giao diện (id, tên tiếng Anh, công thức, dấu hiệu, câu ví dụ) nằm
// ở đây; phần chữ giải thích (tên thì, cách dùng, vài dấu hiệu có lời chú) nằm trong file dịch
// `locales/<ngôn ngữ>/tenses.js`, tra theo id (VD `tenses:items.presentSimple.usage`).
const TENSE_DATA = [
  {
    id: 'present_simple',
    enName: 'Present Simple',
    group: 'present',
    structure: {
      aff: 'S + V(s/es) + O',
      neg: 'S + do/does not + V + O',
      q: 'Do/Does + S + V + O?',
    },
    signals: ['always', 'usually', 'often', 'sometimes', 'every day/week', 'never'],
    example: (w) => ({
      aff: `I learn the word "${w}" every day.`,
      neg: `I do not learn the word "${w}" every day.`,
      q: `Do I learn the word "${w}" every day?`,
    }),
  },
  {
    id: 'present_continuous',
    enName: 'Present Continuous',
    group: 'present',
    structure: {
      aff: 'S + am/is/are + V-ing + O',
      neg: 'S + am/is/are + not + V-ing + O',
      q: 'Am/Is/Are + S + V-ing + O?',
    },
    signals: ['now', 'right now', 'at the moment', 'at present', 'Look!', 'Listen!'],
    example: (w) => ({
      aff: `I am learning the word "${w}" right now.`,
      neg: `I am not learning the word "${w}" right now.`,
      q: `Am I learning the word "${w}" right now?`,
    }),
  },
  {
    id: 'present_perfect',
    enName: 'Present Perfect',
    group: 'present',
    structure: {
      aff: 'S + have/has + V3/ed + O',
      neg: 'S + have/has + not + V3/ed + O',
      q: 'Have/Has + S + V3/ed + O?',
    },
    signals: ['already', 'just', 'yet', 'ever', 'never', 'since', 'for', 'recently'],
    example: (w) => ({
      aff: `I have already learned the word "${w}".`,
      neg: `I have not learned the word "${w}" yet.`,
      q: `Have I learned the word "${w}" yet?`,
    }),
  },
  {
    id: 'present_perfect_continuous',
    enName: 'Present Perfect Continuous',
    group: 'present',
    structure: {
      aff: 'S + have/has + been + V-ing + O',
      neg: 'S + have/has + not + been + V-ing + O',
      q: 'Have/Has + S + been + V-ing + O?',
    },
    signals: ['since', 'for', 'all day', 'recently', 'lately', 'how long'],
    example: (w) => ({
      aff: `I have been learning the word "${w}" for an hour.`,
      neg: `I have not been learning the word "${w}" for long.`,
      q: `Have I been learning the word "${w}" for long?`,
    }),
  },
  {
    id: 'past_simple',
    enName: 'Past Simple',
    group: 'past',
    structure: {
      aff: 'S + V2/ed + O',
      neg: 'S + did not + V + O',
      q: 'Did + S + V + O?',
    },
    signals: ['yesterday', 'last night/week/year', 'ago', 'in 1999', 'when I was young'],
    example: (w) => ({
      aff: `I learned the word "${w}" yesterday.`,
      neg: `I did not learn the word "${w}" yesterday.`,
      q: `Did I learn the word "${w}" yesterday?`,
    }),
  },
  {
    id: 'past_continuous',
    enName: 'Past Continuous',
    group: 'past',
    structure: {
      aff: 'S + was/were + V-ing + O',
      neg: 'S + was/were + not + V-ing + O',
      q: 'Was/Were + S + V-ing + O?',
    },
    signals: ['while', 'when', 'at 10 o’clock last night', 'at this time yesterday'],
    example: (w) => ({
      aff: `I was learning the word "${w}" when you called.`,
      neg: `I was not learning the word "${w}" when you called.`,
      q: `Was I learning the word "${w}" when you called?`,
    }),
  },
  {
    id: 'past_perfect',
    enName: 'Past Perfect',
    group: 'past',
    structure: {
      aff: 'S + had + V3/ed + O',
      neg: 'S + had not + V3/ed + O',
      q: 'Had + S + V3/ed + O?',
    },
    signals: ['before', 'after', 'by the time', { key: 'tenses:signals.alreadyInPast' }, 'when'],
    example: (w) => ({
      aff: `I had learned the word "${w}" before the test.`,
      neg: `I had not learned the word "${w}" before the test.`,
      q: `Had I learned the word "${w}" before the test?`,
    }),
  },
  {
    id: 'past_perfect_continuous',
    enName: 'Past Perfect Continuous',
    group: 'past',
    structure: {
      aff: 'S + had + been + V-ing + O',
      neg: 'S + had not + been + V-ing + O',
      q: 'Had + S + been + V-ing + O?',
    },
    signals: ['for', 'since', 'before'],
    example: (w) => ({
      aff: `I had been learning the word "${w}" for an hour before I took a break.`,
      neg: `I had not been learning the word "${w}" for long before I took a break.`,
      q: `Had I been learning the word "${w}" for long before I took a break?`,
    }),
  },
  {
    id: 'future_simple',
    enName: 'Future Simple',
    group: 'future',
    structure: {
      aff: 'S + will + V + O',
      neg: 'S + will not + V + O',
      q: 'Will + S + V + O?',
    },
    signals: ['tomorrow', 'next week/month/year', 'soon', 'in the future'],
    example: (w) => ({
      aff: `I will learn the word "${w}" tomorrow.`,
      neg: `I will not learn the word "${w}" tomorrow.`,
      q: `Will I learn the word "${w}" tomorrow?`,
    }),
  },
  {
    id: 'future_continuous',
    enName: 'Future Continuous',
    group: 'future',
    structure: {
      aff: 'S + will + be + V-ing + O',
      neg: 'S + will not + be + V-ing + O',
      q: 'Will + S + be + V-ing + O?',
    },
    signals: ['at this time tomorrow', 'this time next week'],
    example: (w) => ({
      aff: `I will be learning the word "${w}" this time tomorrow.`,
      neg: `I will not be learning the word "${w}" this time tomorrow.`,
      q: `Will I be learning the word "${w}" this time tomorrow?`,
    }),
  },
  {
    id: 'future_perfect',
    enName: 'Future Perfect',
    group: 'future',
    structure: {
      aff: 'S + will + have + V3/ed + O',
      neg: 'S + will not + have + V3/ed + O',
      q: 'Will + S + have + V3/ed + O?',
    },
    signals: ['by', 'by the time', 'before', 'by next week'],
    example: (w) => ({
      aff: `I will have learned the word "${w}" by next week.`,
      neg: `I will not have learned the word "${w}" by next week.`,
      q: `Will I have learned the word "${w}" by next week?`,
    }),
  },
  {
    id: 'future_perfect_continuous',
    enName: 'Future Perfect Continuous',
    group: 'future',
    structure: {
      aff: 'S + will + have + been + V-ing + O',
      neg: 'S + will not + have + been + V-ing + O',
      q: 'Will + S + have + been + V-ing + O?',
    },
    signals: [{ key: 'tenses:signals.forDurationByThen' }, 'by the time'],
    example: (w) => ({
      aff: `I will have been learning the word "${w}" for a month by then.`,
      neg: `I will not have been learning the word "${w}" for a month by then.`,
      q: `Will I have been learning the word "${w}" for a month by then?`,
    }),
  },
]

// Gắn phần chữ theo ngôn ngữ giao diện vào dữ liệu gốc dưới dạng getter — mỗi lần đọc `name` /
// `usage` / `signals` đều tra file dịch LÚC ĐÓ, nên đổi ngôn ngữ là có chữ mới mà hình dạng dữ
// liệu (và mọi nơi đang đọc `t.name`, `t.usage`…) không phải đổi.
const camelCase = (id) => id.replace(/_(\w)/g, (_, c) => c.toUpperCase())

function defineTense(data) {
  const base = `tenses:items.${camelCase(data.id)}`
  const { signals, ...rest } = data
  return {
    ...rest,
    get name() {
      return i18n.t(`${base}.name`)
    },
    get usage() {
      return i18n.t(`${base}.usage`, { returnObjects: true })
    },
    get signals() {
      return signals.map((s) => (typeof s === 'string' ? s : i18n.t(s.key)))
    },
  }
}

export const TENSES = TENSE_DATA.map(defineTense)

export const TENSE_GROUPS = ['present', 'past', 'future'].map((id) => ({
  id,
  labelKey: `tenses:groups.${id}`,
  get label() {
    return i18n.t(`tenses:groups.${id}`)
  },
}))

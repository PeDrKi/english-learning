import { describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { MAX_IMPORT_BYTES, buildCSV, buildExportPayload, parseImportFile } from './importExport'

const decks = [{ id: 'd1', name: 'Công việc', color: '#111' }]
const words = [
  {
    word: 'apple',
    meaning: 'quả táo',
    example: 'an apple',
    ipa: '/ˈæpəl/',
    audio_url: '',
    deck_id: 'd1',
    tags: ['fruit', 'easy'],
  },
  { word: 'run', meaning: 'chạy', deck_id: null, tags: [] },
]

describe('buildExportPayload', () => {
  it('ghép đúng tên chủ đề theo deck_id, để trống nếu từ không thuộc chủ đề nào', () => {
    const payload = buildExportPayload(decks, words)
    expect(payload.words[0].deck).toBe('Công việc')
    expect(payload.words[1].deck).toBe('')
  })

  it('nối nhãn (tags) bằng "; ", để trống nếu không có nhãn', () => {
    const payload = buildExportPayload(decks, words)
    expect(payload.words[0].tags).toBe('fruit; easy')
    expect(payload.words[1].tags).toBe('')
  })

  it('điền chuỗi rỗng cho các trường tuỳ chọn còn thiếu (example/ipa/audio_url)', () => {
    const payload = buildExportPayload(decks, words)
    expect(payload.words[1].example).toBe('')
    expect(payload.words[1].ipa).toBe('')
    expect(payload.words[1].audio_url).toBe('')
  })
})

describe('parseImportFile', () => {
  it('đọc đúng file JSON do chính app xuất ra (tags dạng mảng)', async () => {
    const json = JSON.stringify({
      words: [{ word: ' apple ', meaning: ' quả táo ', deck: 'Công việc', tags: ['fruit', 'easy'] }],
    })
    const file = new File([json], 'backup.json', { type: 'application/json' })
    const rows = await parseImportFile(file)
    expect(rows).toEqual([
      {
        word: 'apple',
        meaning: 'quả táo',
        meaning_en: '',
        example: '',
        ipa: '',
        audio_url: '',
        deck: 'Công việc',
        tags: ['fruit', 'easy'],
        pos: '',
      },
    ])
  })

  it('đọc đúng file CSV (có header), tách nhãn theo dấu ; hoặc ,', async () => {
    const csv = 'word,meaning,deck,tags\napple,quả táo,Công việc,fruit; easy\nrun,chạy,,sports,extra'
    // Papa.parse mặc định tách theo dấu phẩy của CSV nên dòng "run" ở trên minh hoạ input thô —
    // dùng input có dấu ; trong cột tags để không lẫn với dấu phẩy phân cách cột CSV.
    const file = new File([csv], 'backup.csv', { type: 'text/csv' })
    const rows = await parseImportFile(file)
    expect(rows[0]).toEqual({
      word: 'apple',
      meaning: 'quả táo',
      meaning_en: '',
      example: '',
      ipa: '',
      audio_url: '',
      deck: 'Công việc',
      tags: ['fruit', 'easy'],
      pos: '',
    })
  })

  it('phân biệt định dạng theo ĐUÔI FILE (.json vs còn lại đều coi là CSV)', async () => {
    const csv = 'word,meaning\nrun,chạy'
    const file = new File([csv], 'backup.CSV', { type: 'text/csv' }) // đuôi hoa — vẫn phải nhận diện đúng
    const rows = await parseImportFile(file)
    expect(rows[0].word).toBe('run')
  })

  it('JSON hỏng (không parse được) → reject với thông báo dễ hiểu', async () => {
    const file = new File(['{ không phải json hợp lệ'], 'backup.json', { type: 'application/json' })
    await expect(parseImportFile(file)).rejects.toThrow('File không đúng định dạng.')
  })

  it('JSON hợp lệ nhưng thiếu field "words" → trả về mảng rỗng thay vì lỗi', async () => {
    const file = new File(['{}'], 'backup.json', { type: 'application/json' })
    const rows = await parseImportFile(file)
    expect(rows).toEqual([])
  })

  it('thông báo lỗi theo ngôn ngữ giao diện; tên trường dữ liệu không đổi', async () => {
    await i18n.changeLanguage('en')
    const file = new File(['{ not json'], 'broken.json', { type: 'application/json' })
    await expect(parseImportFile(file)).rejects.toThrow('The file is not in a valid format.')
    const payload = buildExportPayload([], [{ word: 'apple', meaning: 'quả táo' }])
    expect(Object.keys(payload.words[0])).toEqual([
      'word',
      'meaning',
      'meaning_en',
      'example',
      'ipa',
      'audio_url',
      'deck',
      'tags',
      'pos',
    ])
  })
})

describe('từ loại trong file sao lưu', () => {
  it('xuất mã từ loại, nhập lại (CSV và JSON) giữ nguyên để importWords làm sạch', async () => {
    const list = [{ word: 'fast', meaning: 'nhanh', deck_id: null, tags: [], pos: ['adjective', 'adverb'] }]
    expect(buildExportPayload([], list).words[0].pos).toBe('adjective; adverb')
    const csvRows = await parseImportFile(new File([buildCSV([], list)], 'a.csv', { type: 'text/csv' }))
    expect(csvRows[0].pos).toBe('adjective; adverb')
    const json = JSON.stringify(buildExportPayload([], list))
    const jsonRows = await parseImportFile(new File([json], 'a.json', { type: 'application/json' }))
    expect(jsonRows[0].pos).toBe('adjective; adverb')
  })
})

describe('nghĩa tiếng Anh trong file sao lưu', () => {
  it('xuất meaning_en, nhập lại (CSV và JSON) giữ nguyên; file cũ không có cột này thì để trống', async () => {
    const list = [{ word: 'luggage', meaning: 'hành lý', meaning_en: 'bags for travel', deck_id: null, tags: [] }]
    const csvRows = await parseImportFile(new File([buildCSV([], list)], 'a.csv', { type: 'text/csv' }))
    expect(csvRows[0].meaning_en).toBe('bags for travel')
    const json = JSON.stringify(buildExportPayload([], list))
    const jsonRows = await parseImportFile(new File([json], 'a.json', { type: 'application/json' }))
    expect(jsonRows[0].meaning_en).toBe('bags for travel')
    const old = await parseImportFile(new File(['word,meaning\nrun,chạy'], 'old.csv', { type: 'text/csv' }))
    expect(old[0].meaning_en || '').toBe('')
  })
})

describe('CSV an toàn khi mở bằng Excel', () => {
  const evil = [
    { word: '=HYPERLINK("http://x.test","bấm")', meaning: '+1', example: '@SUM(A1)', deck_id: null, tags: [] },
  ]

  it("thêm dấu ' trước ô trông như công thức khi xuất", () => {
    const csv = buildCSV([], evil)
    expect(csv).toContain(`"'=HYPERLINK(""http://x.test"",""bấm"")"`)
    expect(csv).toContain("'+1")
    expect(csv).toContain("'@SUM(A1)")
  })

  it('xuất rồi nhập lại thì giữ nguyên chữ gốc', async () => {
    const file = new File([buildCSV([], evil)], 'backup.csv', { type: 'text/csv' })
    const [row] = await parseImportFile(file)
    expect(row.word).toBe('=HYPERLINK("http://x.test","bấm")')
    expect(row.meaning).toBe('+1')
    expect(row.example).toBe('@SUM(A1)')
  })

  it("không đụng tới dấu ' bình thường trong từ", async () => {
    const file = new File(["word,meaning\n'til,cho đến khi\n"], 'a.csv', { type: 'text/csv' })
    const [row] = await parseImportFile(file)
    expect(row.word).toBe("'til")
  })
})

describe('giới hạn dung lượng file nhập', () => {
  it('từ chối file quá lớn mà không đọc nội dung', async () => {
    await i18n.changeLanguage('vi')
    const file = new File(['{}'], 'big.json', { type: 'application/json' })
    Object.defineProperty(file, 'size', { value: MAX_IMPORT_BYTES + 1 })
    await expect(parseImportFile(file)).rejects.toThrow('File quá lớn (tối đa 20 MB).')
  })
})

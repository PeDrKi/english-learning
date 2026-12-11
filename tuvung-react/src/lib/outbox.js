// "Hộp thư đi" — hàng đợi các kết quả học CHƯA gửi được lên máy chủ vì mất mạng. Hàm thuần
// (không đụng React/mạng/IndexedDB) để test được; DataContext lo việc lưu và gọi API.
//
// 4 loại mục:
//   { type: 'progress', wordId, fields }        — tiến trình học (SRS/quiz) của 1 từ
//   { type: 'phraseProgress', phraseId, fields } — tiến trình ôn của 1 câu giao tiếp
//   { type: 'collocationProgress', collocationId, fields } — tiến trình ôn của 1 collocation
//     (cùng bảng với câu giao tiếp ở máy chủ nhưng khác endpoint: /collocations/:id/progress)
//   { type: 'review', entry: { word_id | phrase_id, quality, direction, reviewed_at } } — 1 dòng nhật ký ôn
//
// Tiến trình của cùng 1 từ được GỘP vào 1 mục (giá trị mới đè giá trị cũ từng field): ôn 1 từ
// 3 lần lúc mất mạng chỉ cần gửi trạng thái cuối. Nhật ký ôn thì giữ đủ từng dòng. Mục đang
// gửi dở (`sending`) không được gộp thêm — nếu gộp, phần mới sẽ mất khi mục đó gửi xong.

export const isNetworkError = (error) => error?.code === 'network_error'

// Gộp tiến trình theo (loại, khoá) — dùng chung cho từ và câu giao tiếp.
function enqueueMerged(queue, type, keyName, key, fields) {
  const index = queue.findIndex((item) => item.type === type && item[keyName] === key && !item.sending)
  if (index === -1) return [...queue, { type, [keyName]: key, fields: { ...fields } }]
  return queue.map((item, i) => (i === index ? { ...item, fields: { ...item.fields, ...fields } } : item))
}

export function enqueueProgress(queue, wordId, fields) {
  return enqueueMerged(queue, 'progress', 'wordId', wordId, fields)
}

export function enqueuePhraseProgress(queue, phraseId, fields) {
  return enqueueMerged(queue, 'phraseProgress', 'phraseId', phraseId, fields)
}

export function enqueueCollocationProgress(queue, collocationId, fields) {
  return enqueueMerged(queue, 'collocationProgress', 'collocationId', collocationId, fields)
}

export function enqueueReview(queue, entry) {
  return [...queue, { type: 'review', entry: { ...entry } }]
}

// Đè các thay đổi tiến trình còn chờ gửi lên danh sách từ vừa tải từ máy chủ — máy chủ chưa
// biết các thay đổi này, không đè thì thẻ vừa học lúc mất mạng sẽ hiện lại là "đến hạn".
function applyPending(items, queue, type, keyName) {
  const pending = new Map()
  for (const item of queue) {
    if (item.type === type) pending.set(item[keyName], { ...pending.get(item[keyName]), ...item.fields })
  }
  if (pending.size === 0) return items
  return items.map((x) => (pending.has(x.id) ? { ...x, ...pending.get(x.id) } : x))
}

export function applyPendingProgress(words, queue) {
  return applyPending(words, queue, 'progress', 'wordId')
}

// Như trên, cho câu giao tiếp: câu vừa ôn lúc mất mạng không được hiện lại là "đến hạn".
export function applyPendingPhraseProgress(phrases, queue) {
  return applyPending(phrases, queue, 'phraseProgress', 'phraseId')
}

export function applyPendingCollocationProgress(collocations, queue) {
  return applyPending(collocations, queue, 'collocationProgress', 'collocationId')
}

const PROGRESS_TYPES = ['progress', 'phraseProgress', 'collocationProgress']

// Phân loại kết quả gửi 1 mục:
//   'sent'  — xong, bỏ khỏi hàng đợi.
//   'drop'  — máy chủ TỪ CHỐI hẳn (VD: từ đã bị xoá → 404, dữ liệu không hợp lệ → 400): gửi lại
//             bao nhiêu lần cũng vậy, bỏ đi để không kẹt cả hàng.
//   'retry' — lỗi tạm thời (mất mạng, máy chủ lỗi/quá tải, hết phiên): giữ lại, thử sau.
export function classifyResult(error) {
  if (!error) return 'sent'
  const { status } = error
  if (error.code === 'network_error' || !status || status >= 500 || status === 401 || status === 429) return 'retry'
  return 'drop'
}

// Bỏ cờ `sending` còn sót (app bị đóng giữa lúc đang gửi) khi nạp hàng đợi từ kho lên.
export function reviveQueue(stored) {
  if (!Array.isArray(stored)) return []
  return stored
    .filter((item) => item && (PROGRESS_TYPES.includes(item.type) || item.type === 'review'))
    .map(({ sending, ...item }) => {
      void sending
      return item
    })
}

// Số "kết quả học" đang chờ đồng bộ để HIỂN THỊ cho người dùng. Mỗi lượt ôn sinh 2 mục trong hàng
// đợi (tiến trình của từ + 1 dòng nhật ký) nên đếm số mục sẽ ra gấp đôi số lượt ôn thật. Lấy số
// lớn hơn giữa 2 loại: đúng bằng số lượt ôn trong trường hợp thường, và vẫn > 0 khi chỉ còn 1 loại
// chưa gửi xong.
export function countPendingResults(queue) {
  let progress = 0
  let reviews = 0
  for (const item of queue) {
    if (item.type === 'review') reviews++
    else if (PROGRESS_TYPES.includes(item.type)) progress++
  }
  return Math.max(progress, reviews)
}

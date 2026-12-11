// Kho lưu trên máy (IndexedDB) cho chế độ học khi mất mạng: 1 bảng khoá → giá trị duy nhất.
//
// Dùng IndexedDB thay vì localStorage vì bản sao từ vựng có thể lớn (vài nghìn từ) — localStorage
// giới hạn ~5MB, lại ghi đồng bộ nên làm khựng giao diện. Mọi hàm đều "không bao giờ ném lỗi":
// nơi không có IndexedDB (trình duyệt riêng tư đời cũ, môi trường test) hay ổ đầy thì coi như
// không có kho — app vẫn chạy bình thường, chỉ là không dùng được khi mất mạng.

const DB_NAME = 'tuvung-offline'
const STORE = 'kv'

let dbPromise = null

function openDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1)
        req.onupgradeneeded = () => req.result.createObjectStore(STORE)
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => resolve(null)
        req.onblocked = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
  }
  return dbPromise
}

// Chạy 1 thao tác trên bảng; lỗi bất kỳ → trả `fallback`.
async function run(mode, fallback, action) {
  const db = await openDb()
  if (!db) return fallback
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, mode)
      const req = action(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(mode === 'readonly' ? (req.result ?? fallback) : true)
      tx.onerror = () => resolve(fallback)
      tx.onabort = () => resolve(fallback)
    } catch {
      resolve(fallback)
    }
  })
}

export const offlineGet = (key) => run('readonly', null, (store) => store.get(key))
export const offlineSet = (key, value) => run('readwrite', false, (store) => store.put(value, key))
// Xoá sạch kho — gọi khi người dùng CHỦ ĐỘNG đăng xuất, để dữ liệu không nằm lại trên máy dùng chung.
export const offlineClear = () => run('readwrite', false, (store) => store.clear())

export const snapshotKey = (userId) => `snapshot:${userId}`
export const outboxKey = (userId) => `outbox:${userId}`
export const phrasesKey = (userId) => `phrases:${userId}`
export const collocationsKey = (userId) => `collocations:${userId}`

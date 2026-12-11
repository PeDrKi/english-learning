// "Học chủ đề này" từ trang khác (VD bộ bài đọc): ghi lại chủ đề cần lọc, rồi tab Học đọc đúng 1 lần
// lúc mở. Dùng sessionStorage (không phải localStorage) để không ảnh hưởng lần mở app sau.
const KEY = 'tuvung-study-deck'

export function requestStudyDeck(deckId) {
  try {
    sessionStorage.setItem(KEY, deckId)
  } catch {
    // không lưu được thì tab Học mở như bình thường (không lọc)
  }
}

export function takeStudyDeck() {
  try {
    const id = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    return id || null
  } catch {
    return null
  }
}

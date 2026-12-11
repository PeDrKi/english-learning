// Nhận nội dung được CHIA SẺ từ app khác của điện thoại.
//
// Khi app được cài (PWA), `share_target` trong public/manifest.json đăng ký "Từ Vựng" vào bảng
// Chia sẻ của hệ điều hành: bôi đen một từ trong trình duyệt/Kindle/ghi chú → Chia sẻ → Từ Vựng,
// và hệ thống mở `/add?text=...`. Nhờ vậy khoảng cách từ "gặp từ mới" tới "đã lưu" ngắn lại còn
// vài giây — đó mới là nút thắt thật sự của một cuốn sổ từ vựng cá nhân.
//
// Lưu ý: Android/Chrome có share_target; iOS (Safari) chưa hỗ trợ — ở đó vẫn phải dán tay vào tab
// "Dán đoạn văn".

/**
 * Đọc nội dung được chia sẻ từ URL rồi DỌN URL (replaceState) — gọi đúng một lần lúc mở màn
 * "Thêm từ". Dọn để tải lại trang không nạp lại nội dung cũ, và Back không quay về URL có dữ liệu.
 */
export function consumeSharedText(loc = typeof window === 'undefined' ? null : window.location) {
  if (!loc) return ''
  const params = new URLSearchParams(loc.search || '')
  // `text` là phần chính; vài app gửi tiêu đề/URL thay vì nội dung, nên lấy cả 3 rồi ghép.
  const text = [params.get('text'), params.get('title')].filter(Boolean).join(' ').trim()
  if (!text) return ''
  try {
    window.history.replaceState(window.history.state, '', loc.pathname)
  } catch {
    // Trình duyệt chặn history (hiếm) — không sao, chỉ là URL còn nguyên tham số.
  }
  return text
}

// Một từ đơn lẻ thì điền thẳng vào ô "Từ tiếng Anh"; cả đoạn thì đưa sang màn chọn từ.
export const isSingleWord = (text) => /^[A-Za-z][A-Za-z'-]*$/.test(text.trim())

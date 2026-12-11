// Chạy trước cả React (nạp đồng bộ từ <head> của index.html): đọc lựa chọn Sáng/Tối/Theo-hệ-thống
// đã lưu rồi gắn data-theme lên <html> ngay, để không nhấp nháy sai màu lúc tải trang.
// File tĩnh, không qua bundler — chỉ dùng cú pháp JS cũ (var, function) cho mọi trình duyệt.
;(function () {
  try {
    var saved = localStorage.getItem('tuvung-theme')
    var effective =
      saved === 'light' || saved === 'dark'
        ? saved
        : window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'
    document.documentElement.setAttribute('data-theme', effective)
  } catch (e) {
    // localStorage/matchMedia không dùng được — cứ để mặc định (chế độ tối) trong index.css.
  }
})()

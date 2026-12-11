import { api } from './apiClient'

// Số dòng mỗi trang khi tải danh sách dài — bằng mức tối đa BE cho phép.
//
// Phân trang theo con trỏ nên các trang PHẢI gọi nối đuôi nhau: trang sau cần con trỏ của trang
// trước. Trên điện thoại dùng 4G, mỗi lượt đi-về tốn 170–400ms, nên số lượt mới là thứ quyết định
// thời gian chờ, không phải dung lượng (phản hồi đã được nén brotli). Đo trên tài khoản 5000 từ:
// đổi 500 → 1000 giảm thời gian từ lúc mở app tới lúc thấy thẻ đầu tiên khoảng 16%.
export const PAGE_SIZE = 1000

// Tải TOÀN BỘ 1 danh sách qua nhiều trang (GET path?limit=...&cursor=...), trả { data: mảng, error }.
// 1 trang lỗi → trả lỗi đó (không trả danh sách thiếu, tránh hiểu nhầm là "đã hết dữ liệu").
// `onPage(items, { done })` (tuỳ chọn): gọi sau MỖI trang, với toàn bộ số dòng đã nhận được tới
// lúc đó. Dùng để vẽ sớm thay vì ngồi chờ hết: tài khoản 20.000 từ (mức hạn mức cho phép) cần 20
// trang nối đuôi nhau, trên 4G chậm là hơn 10 giây màn hình trống nếu đợi đủ.
export async function fetchAllPages(path, pageSize = PAGE_SIZE, onPage) {
  const items = []
  let cursor = null
  for (;;) {
    const query = `limit=${pageSize}` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : '')
    const { data, error } = await api.get(`${path}?${query}`)
    if (error) return { data: null, error }
    // BE bản cũ (chưa hỗ trợ phân trang) bỏ qua `limit` và trả thẳng mảng đầy đủ.
    if (Array.isArray(data)) {
      onPage?.(data, { done: true })
      return { data, error: null }
    }
    items.push(...(data?.items || []))
    cursor = data?.next_cursor || null
    onPage?.(items, { done: !cursor })
    if (!cursor) return { data: items, error: null }
  }
}

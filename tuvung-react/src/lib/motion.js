// Tên class chuyển động dùng trong JSX (định nghĩa ở src/styles/motion.css). Dùng hằng thay vì gõ
// tay để đổi nhịp điệu toàn app ở một chỗ và không gõ sai tên.
export const MOTION = {
  enter: 'motion-enter', // nội dung mới xuất hiện: mờ dần + trồi nhẹ
  fade: 'motion-fade',
  pop: 'motion-pop', // phần tử nhỏ bật ra (huy hiệu, kết quả)
  cardIn: 'motion-card-in', // thẻ flashcard kế tiếp
  correct: 'motion-correct', // phản hồi đúng
  shake: 'motion-shake', // phản hồi sai
  celebrate: 'motion-celebrate', // ăn mừng (xong phiên)
  glow: 'motion-glow', // vừa đạt mốc
  growY: 'motion-grow-y', // cột biểu đồ lớn dần
  growX: 'motion-grow-x',
  stagger: 'motion-stagger', // đặt trên phần tử CHA: các con hiện dần lần lượt
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : true // không có matchMedia (môi trường test/SSR) → coi như không chuyển động
}

// Dòng trong danh sách (từ vựng, câu giao tiếp, chủ đề): làm nổi dòng con trỏ chuột đang chỉ tới.
// Tailwind bọc sẵn `hover:` trong @media (hover: hover) nên trên điện thoại không có tác dụng gì —
// đây thuần tuý là tiện ích cho người dùng chuột trên màn hình rộng, nơi mỗi hàng có nhiều nút nhỏ.
export const HOVER_ROW = 'transition-colors hover:border-primary/30 hover:bg-secondary'

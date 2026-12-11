import { cn } from '@/lib/utils'

/**
 * Màn "làm một việc" (Quiz, Chính tả): tiêu đề VÀ nội dung nằm trong cùng MỘT cột hẹp canh giữa.
 * Trên máy tính, nếu không gom lại thì tiêu đề dạt sát trái còn khung nội dung lại nằm giữa màn
 * hình — hai thứ cách nhau vài trăm pixel, nhìn như hai khối rời nhau.
 */
export default function FocusColumn({ className, children }) {
  return <div className={cn('mx-auto w-full max-w-[560px]', className)}>{children}</div>
}

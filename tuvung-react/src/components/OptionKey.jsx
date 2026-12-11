import { Kbd } from '@/components/ui/kbd'

/**
 * Số phím tắt (1–4) hiện ngay trên từng lựa chọn trả lời. Chỉ hiện ở bố cục máy tính: ở đó mới có
 * bàn phím, và đây là cách duy nhất để biết phím nào ứng với đáp án nào mà không phải đếm.
 * aria-hidden: dòng "Phím tắt: 1–4 chọn đáp án" bên dưới đã nói điều này cho trình đọc màn hình.
 */
export default function OptionKey({ index }) {
  return (
    <Kbd className="hidden shrink-0 self-center bg-background/60 min-[721px]:inline-flex" aria-hidden="true">
      {index + 1}
    </Kbd>
  )
}

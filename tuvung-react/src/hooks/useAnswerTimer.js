import { useCallback, useEffect, useRef } from 'react'

/**
 * Đo thời gian trả lời: bắt đầu đếm mỗi khi `key` đổi (thẻ / câu hỏi mới hiện ra), trả về hàm cho
 * biết đã trôi qua bao nhiêu mili giây. Dùng cho dữ liệu "lịch ôn thông minh" (lib/reviewSignals.js).
 */
export function useAnswerTimer(key) {
  const startRef = useRef(0)
  useEffect(() => {
    startRef.current = Date.now()
  }, [key])
  return useCallback(() => (startRef.current ? Date.now() - startRef.current : undefined), [])
}

import { useCallback, useRef, useState } from 'react'
import * as collocationsApi from '../api/collocationsApi'
import * as phrasesApi from '../api/phrasesApi'
import * as progressApi from '../api/progressApi'
import * as reviewLogApi from '../api/reviewLogApi'
import { offlineGet, offlineSet, outboxKey } from '../lib/offlineStore'
import {
  classifyResult,
  enqueueCollocationProgress,
  enqueuePhraseProgress,
  enqueueProgress,
  enqueueReview,
  isNetworkError,
  reviveQueue,
  countPendingResults,
} from '../lib/outbox'

// Gửi 1 mục của hàng đợi lên đúng API theo loại (xem lib/outbox.js).
function sendItem(item) {
  if (item.type === 'progress') return progressApi.upsertProgress({ word_id: item.wordId, ...item.fields })
  if (item.type === 'phraseProgress') return phrasesApi.updatePhraseProgress(item.phraseId, item.fields)
  if (item.type === 'collocationProgress') {
    return collocationsApi.updateCollocationProgress(item.collocationId, item.fields)
  }
  return reviewLogApi.insertReviewLogEntry(item.entry, { reviewedAt: item.entry.reviewed_at })
}

// Hàng đợi "kết quả học chưa gửi được" + trạng thái kết nối, cho chế độ học khi mất mạng.
// Tách khỏi DataContext để phần đồng bộ (lưu hàng đợi xuống máy, gửi lại, phân loại lỗi) nằm 1
// chỗ; DataContext chỉ quyết định KHI NÀO xếp hàng / gửi / tải lại. Luật gộp và phân loại lỗi
// là hàm thuần ở lib/outbox.js.
//
// Hàng đợi sống trong ref (không phải state): nó đổi giữa các bước `await` của 1 lần gửi, và
// các hàm gọi sau phải thấy giá trị mới nhất ngay — state chỉ dùng cho thứ cần hiển thị
// (`offline`, `pendingSyncCount`).
export function useOutbox() {
  // true = không kết nối được máy chủ (đang hiện bản sao lưu trên máy và/hoặc còn kết quả chờ gửi).
  const [offline, setOffline] = useState(false)
  const [pendingSyncCount, setPendingSyncCount] = useState(0)
  const offlineRef = useRef(false)
  const outboxRef = useRef([]) // [{ type: 'progress' | 'phraseProgress' | 'review', ... }] — xem lib/outbox.js
  const ownerRef = useRef(null) // hàng đợi đang nạp là của user nào
  const flushingRef = useRef(null) // promise của lần gửi đang chạy (không gửi chồng 2 lần)

  const markOffline = useCallback((value) => {
    offlineRef.current = value
    setOffline(value)
  }, [])

  const setOutbox = useCallback((next) => {
    outboxRef.current = next
    setPendingSyncCount(countPendingResults(next))
    if (ownerRef.current) offlineSet(outboxKey(ownerRef.current), next)
  }, [])

  // Nạp hàng đợi đã lưu trên máy (1 lần cho mỗi user) — kết quả học từ lần mở app trước.
  const loadOutbox = useCallback(async (userId) => {
    if (ownerRef.current === userId) return
    const stored = reviveQueue(await offlineGet(outboxKey(userId)))
    if (ownerRef.current === userId) return // lần gọi song song khác đã nạp xong
    ownerRef.current = userId
    // Gộp với mục vừa phát sinh trong lúc chờ đọc kho (hiếm), mục cũ đứng trước.
    outboxRef.current = [...stored, ...outboxRef.current]
    setPendingSyncCount(countPendingResults(outboxRef.current))
  }, [])

  // Gửi lần lượt các kết quả đang chờ. Dừng ở mục đầu tiên gặp lỗi tạm thời (mất mạng...), bỏ
  // mục bị máy chủ từ chối hẳn. Trả về true nếu hàng đợi đã trống.
  const flushOutbox = useCallback(() => {
    if (flushingRef.current) return flushingRef.current
    const run = async () => {
      for (;;) {
        const item = outboxRef.current.find((i) => !i.sending)
        if (!item) break
        const sendingItem = { ...item, sending: true }
        outboxRef.current = outboxRef.current.map((i) => (i === item ? sendingItem : i))
        const { error } = await sendItem(item)
        const outcome = classifyResult(error)
        if (outcome === 'retry') {
          // Trả mục về trạng thái chờ; nếu trong lúc gửi có thay đổi mới cho cùng từ (mục riêng
          // đứng sau), thứ tự gửi vẫn đúng: cũ trước, mới sau.
          setOutbox(outboxRef.current.map((i) => (i === sendingItem ? item : i)))
          if (isNetworkError(error)) markOffline(true)
          return false
        }
        if (outcome === 'drop') console.warn('Bỏ 1 kết quả học không đồng bộ được:', error.message)
        setOutbox(outboxRef.current.filter((i) => i !== sendingItem))
      }
      return true
    }
    flushingRef.current = run().finally(() => {
      flushingRef.current = null
    })
    return flushingRef.current
  }, [setOutbox, markOffline])

  const queueProgress = useCallback(
    (wordId, fields) => setOutbox(enqueueProgress(outboxRef.current, wordId, fields)),
    [setOutbox],
  )
  const queuePhraseProgress = useCallback(
    (phraseId, fields) => setOutbox(enqueuePhraseProgress(outboxRef.current, phraseId, fields)),
    [setOutbox],
  )
  const queueCollocationProgress = useCallback(
    (collocationId, fields) => setOutbox(enqueueCollocationProgress(outboxRef.current, collocationId, fields)),
    [setOutbox],
  )
  const queueReview = useCallback((entry) => setOutbox(enqueueReview(outboxRef.current, entry)), [setOutbox])

  // Đăng xuất / đổi người dùng: quên hàng đợi trong bộ nhớ (bản lưu trên máy do nơi khác quyết định).
  const resetOutbox = useCallback(() => {
    outboxRef.current = []
    ownerRef.current = null
    setPendingSyncCount(0)
    markOffline(false)
  }, [markOffline])

  return {
    offline,
    offlineRef,
    markOffline,
    pendingSyncCount,
    outboxRef,
    loadOutbox,
    flushOutbox,
    queueProgress,
    queuePhraseProgress,
    queueCollocationProgress,
    queueReview,
    resetOutbox,
  }
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as phrasesApi from '../api/phrasesApi'
import * as reviewLogApi from '../api/reviewLogApi'
import { useAuth } from './useAuth'
import { useData } from './useData'
import { useToast } from './useToast'
import { PhrasesContext } from './usePhrases'
import i18n from '../i18n'
import { apiErrorMessage } from '../lib/apiErrors'
import { offlineGet, offlineSet, phrasesKey } from '../lib/offlineStore'
import { isNetworkError } from '../lib/outbox'

const SNAPSHOT_SAVE_DELAY_MS = 800 // như DataContext: gom nhiều lần chấm liên tiếp thành 1 lần ghi

// Quản lý "Câu giao tiếp" — kho cụm từ/câu cửa miệng, ĐỘC LẬP với DataContext (words/decks/
// word_progress) nhưng từ migration 006 thì CÓ ôn tập: mỗi câu một dòng phrase_progress, học một
// chiều (nhìn nghĩa tiếng Việt, nhớ lại câu tiếng Anh) bằng đúng thuật toán SRS của từ vựng.
// Trước đó câu chỉ nằm im trong danh sách — lưu vào rồi không có lý do gì quay lại.
// Ôn câu được cả khi mất mạng: danh sách có bản sao trên máy (IndexedDB) và kết quả chấm đi qua
// hàng đợi chung của DataContext — cùng cơ chế với từ vựng.
// Không tham gia Quiz/Chính tả. Vì độc lập và không cần soft-delete-có-hoàn-tác
// (khác `deleteWord`/`deleteDeck` ở DataContext), xoá ở đây là XOÁ THẬT ngay sau khi component
// xác nhận qua `useConfirm()` — không dùng chung UndoBar/pendingDelete của DataContext.
export function PhrasesProvider({ children }) {
  const { user } = useAuth()
  const toast = useToast()
  const [phrases, setPhrases] = useState([])
  const [loaded, setLoaded] = useState(false)

  const { decks, offline, queuePhraseGrade, queueReview, withPendingPhraseProgress } = useData()
  const userId = user?.id ?? null
  // Như DataContext: chỉ ghi bản sao khi state đang chứa dữ liệu THẬT (từ máy chủ hoặc bản sao cũ),
  // để một lần tải lỗi không ghi đè danh sách rỗng lên bản sao tốt đang có.
  const dataValidRef = useRef(false)
  // true = danh sách đang hiện là bản sao trên máy → có mạng lại thì tải lại từ máy chủ.
  const fromSnapshotRef = useRef(false)

  const refreshPhrases = useCallback(async () => {
    const { data, error } = await phrasesApi.listPhrases()
    if (!error) {
      // Đè kết quả ôn còn chờ gửi: máy chủ chưa biết, không đè thì câu vừa ôn hiện lại là "đến hạn".
      setPhrases(withPendingPhraseProgress(data || []))
      dataValidRef.current = true
      fromSnapshotRef.current = false
    } else if (isNetworkError(error)) {
      // Mất mạng: dùng bản sao trên máy để vẫn ôn câu được. Dải "Đang ngoại tuyến" đã báo — không
      // hiện thêm toast lỗi.
      const snapshot = userId ? await offlineGet(phrasesKey(userId)) : null
      if (Array.isArray(snapshot)) {
        setPhrases(withPendingPhraseProgress(snapshot))
        dataValidRef.current = true
        fromSnapshotRef.current = true
      }
    } else toast(i18n.t('data:phrases.loadFailed', { message: apiErrorMessage(error) }), 'error')
    setLoaded(true)
  }, [toast, userId, withPendingPhraseProgress])

  useEffect(() => {
    if (user) refreshPhrases()
    else {
      setPhrases([])
      setLoaded(false)
      dataValidRef.current = false
      fromSnapshotRef.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Lưu bản sao danh sách câu lên máy sau mỗi thay đổi — để lần sau mở app lúc mất mạng vẫn ôn được.
  useEffect(() => {
    if (!userId || !loaded || !dataValidRef.current) return
    const timer = setTimeout(() => offlineSet(phrasesKey(userId), phrases), SNAPSHOT_SAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [userId, loaded, phrases])

  // Có mạng lại → thay bản sao bằng dữ liệu thật. Hai tín hiệu: DataContext hết "ngoại tuyến" (đã
  // gửi xong hàng đợi và tải lại được), và sự kiện `online` của trình duyệt (phòng khi chỉ riêng
  // danh sách câu tải lỗi còn từ vựng thì không).
  useEffect(() => {
    if (user && !offline && fromSnapshotRef.current) refreshPhrases()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline])
  useEffect(() => {
    if (!userId) return
    const onOnline = () => fromSnapshotRef.current && refreshPhrases()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [userId, refreshPhrases])

  // Chủ đề bị xoá → server đã chuyển các câu giao tiếp bên trong về "chưa phân loại"
  // (deck_id = null), nhưng state ở đây vẫn giữ deck_id cũ → lọc theo chủ đề bị lệch cho tới
  // khi tải lại trang. Khi 1 chủ đề đang được câu nào đó tham chiếu biến mất khỏi danh sách,
  // tải lại từ server. KHÔNG tự đặt null ở client: chủ đề cũng có thể biến mất vì mình RỜI
  // NHÓM — khi đó server vẫn giữ deck_id cũ, tải lại mới đúng với dữ liệu thật.
  const prevDeckIdsRef = useRef(null)
  useEffect(() => {
    const currentIds = new Set(decks.map((d) => d.id))
    const prevIds = prevDeckIdsRef.current
    prevDeckIdsRef.current = currentIds
    if (!user || !prevIds) return
    const vanished = [...prevIds].filter((id) => !currentIds.has(id))
    if (vanished.length > 0 && phrases.some((p) => vanished.includes(p.deck_id))) refreshPhrases()
    // Chỉ chạy khi danh sách chủ đề đổi — đọc `phrases` mới nhất tại thời điểm đó là đủ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decks])

  const createPhrase = useCallback(
    async (fields) => {
      const { data, error } = await phrasesApi.insertPhrase({ ...fields, user_id: user.id })
      if (error) {
        toast(i18n.t('data:phrases.saveFailed', { message: apiErrorMessage(error) }), 'error')
        return null
      }
      setPhrases((prev) => [data, ...prev])
      toast(i18n.t('data:phrases.saved'), 'success')
      return data
    },
    [user, toast],
  )

  const editPhrase = useCallback(
    async (id, patch) => {
      const { error } = await phrasesApi.updatePhrase(id, patch)
      if (error) {
        toast(i18n.t('data:phrases.updateFailed', { message: apiErrorMessage(error) }), 'error')
        return false
      }
      setPhrases((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
      toast(i18n.t('data:phrases.updated'), 'success')
      return true
    },
    [toast],
  )

  // Chấm một câu: lưu tiến trình SRS + ghi nhật ký (để lượt ôn câu cũng tính vào chuỗi ngày học).
  // Mất mạng thì xếp vào hàng đợi chung của DataContext (giống từ vựng): việc học không bị chặn,
  // kết quả được gửi lên khi có mạng lại. Lỗi khác (câu đã bị xoá, dữ liệu sai) thì báo thẳng.
  const gradePhrase = useCallback(
    async (id, { quality, ...srsFields }) => {
      setPhrases((prev) => prev.map((p) => (p.id === id ? { ...p, ...srsFields } : p)))
      const entry = { phrase_id: id, quality, reviewed_at: new Date().toISOString() }
      const { error } = await phrasesApi.updatePhraseProgress(id, srsFields)
      if (isNetworkError(error)) {
        queuePhraseGrade(id, srsFields)
        queueReview(entry)
        return true
      }
      if (error) {
        toast(i18n.t('data:phrases.gradeFailed', { message: apiErrorMessage(error) }), 'error')
        return false
      }
      // Nhật ký lỗi chỉ ảnh hưởng thống kê — không báo, việc học vẫn tiếp tục; mất mạng đúng lúc
      // này thì xếp hàng gửi sau để giữ đúng chuỗi ngày học.
      const log = await reviewLogApi.insertReviewLogEntry(entry)
      if (isNetworkError(log.error)) queueReview(entry)
      return true
    },
    [toast, queuePhraseGrade, queueReview],
  )

  const removePhrase = useCallback(
    async (id) => {
      const { error } = await phrasesApi.deletePhrase(id)
      if (error) {
        toast(i18n.t('data:phrases.deleteFailed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      setPhrases((prev) => prev.filter((p) => p.id !== id))
      toast(i18n.t('data:phrases.deleted'), 'success')
    },
    [toast],
  )

  const value = useMemo(
    () => ({ phrases, loaded, createPhrase, editPhrase, gradePhrase, removePhrase, refreshPhrases }),
    [phrases, loaded, createPhrase, editPhrase, gradePhrase, removePhrase, refreshPhrases],
  )

  return <PhrasesContext.Provider value={value}>{children}</PhrasesContext.Provider>
}

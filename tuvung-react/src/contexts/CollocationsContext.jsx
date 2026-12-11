import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as collocationsApi from '../api/collocationsApi'
import * as reviewLogApi from '../api/reviewLogApi'
import { useAuth } from './useAuth'
import { useData } from './useData'
import { useToast } from './useToast'
import { CollocationsContext } from './useCollocations'
import i18n from '../i18n'
import { apiErrorMessage } from '../lib/apiErrors'
import { collocationKey } from '../lib/collocations'
import { collocationsKey, offlineGet, offlineSet } from '../lib/offlineStore'
import { isNetworkError } from '../lib/outbox'

const SNAPSHOT_SAVE_DELAY_MS = 800 // như PhrasesContext
const BULK_CHUNK = 500 // BE nhận tối đa 500 mục mỗi lần

// Collocation (giới từ cố định, mẫu động từ) — cùng khuôn với PhrasesContext: bản sao trên máy để
// ôn khi mất mạng, kết quả chấm đi qua hàng đợi chung của DataContext. Khác ở chỗ CHIA SẺ trong
// nhóm như từ vựng: danh sách có cả mục người khác thêm vào chủ đề nhóm (nút sửa/xoá do
// lib/permissions.js quyết định), và mỗi người một tiến trình học riêng.
export function CollocationsProvider({ children }) {
  const { user } = useAuth()
  const toast = useToast()
  const [collocations, setCollocations] = useState([])
  const [loaded, setLoaded] = useState(false)

  const { decks, offline, queueCollocationGrade, queueReview, withPendingCollocationProgress } = useData()
  const userId = user?.id ?? null
  const dataValidRef = useRef(false)
  const fromSnapshotRef = useRef(false)

  const refreshCollocations = useCallback(async () => {
    const { data, error } = await collocationsApi.listCollocations()
    if (!error) {
      setCollocations(withPendingCollocationProgress(data || []))
      dataValidRef.current = true
      fromSnapshotRef.current = false
    } else if (isNetworkError(error)) {
      const snapshot = userId ? await offlineGet(collocationsKey(userId)) : null
      if (Array.isArray(snapshot)) {
        setCollocations(withPendingCollocationProgress(snapshot))
        dataValidRef.current = true
        fromSnapshotRef.current = true
      }
    } else toast(i18n.t('data:collocations.loadFailed', { message: apiErrorMessage(error) }), 'error')
    setLoaded(true)
  }, [toast, userId, withPendingCollocationProgress])

  useEffect(() => {
    if (user) refreshCollocations()
    else {
      setCollocations([])
      setLoaded(false)
      dataValidRef.current = false
      fromSnapshotRef.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  useEffect(() => {
    if (!userId || !loaded || !dataValidRef.current) return
    const timer = setTimeout(() => offlineSet(collocationsKey(userId), collocations), SNAPSHOT_SAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [userId, loaded, collocations])

  useEffect(() => {
    if (user && !offline && fromSnapshotRef.current) refreshCollocations()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline])
  useEffect(() => {
    if (!userId) return
    const onOnline = () => fromSnapshotRef.current && refreshCollocations()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [userId, refreshCollocations])

  // Danh sách chủ đề đổi (xoá chủ đề, rời/vào nhóm) → tập collocation xem được cũng đổi theo (mục
  // trong chủ đề nhóm hiện/ẩn) → tải lại. Như PhrasesContext, không tự sửa deck_id ở client.
  const prevDeckIdsRef = useRef(null)
  useEffect(() => {
    const currentIds = new Set(decks.map((d) => d.id))
    const prevIds = prevDeckIdsRef.current
    prevDeckIdsRef.current = currentIds
    if (!user || !prevIds) return
    const changed = prevIds.size !== currentIds.size || [...prevIds].some((id) => !currentIds.has(id))
    if (changed) refreshCollocations()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decks])

  const createCollocation = useCallback(
    async (fields) => {
      const { data, error } = await collocationsApi.insertCollocation(fields)
      if (error) {
        toast(i18n.t('data:collocations.saveFailed', { message: apiErrorMessage(error) }), 'error')
        return null
      }
      setCollocations((prev) => [data, ...prev])
      toast(i18n.t('data:collocations.saved'), 'success')
      return data
    },
    [toast],
  )

  // Thêm nhiều mục một lần (bộ có sẵn, nhập file). Trả về số mục đã thêm, hoặc null nếu lỗi.
  const createCollocations = useCallback(
    async (items, { silent = false } = {}) => {
      if (items.length === 0) return 0
      const { data, error } = await collocationsApi.insertCollocations(items)
      if (error) {
        toast(i18n.t('data:collocations.saveFailed', { message: apiErrorMessage(error) }), 'error')
        return null
      }
      setCollocations((prev) => [...(data || []).toReversed(), ...prev])
      if (!silent) toast(i18n.t('data:collocations.savedMany', { count: data.length }), 'success')
      return data.length
    },
    [toast],
  )

  // Nhập từ file sao lưu (rows đã qua parseCollocationRows). Bỏ mục trùng với mục đã có (cùng loại
  // + cùng dạng đầy đủ); `deckIdByName` (tên chủ đề viết thường → id) gắn lại chủ đề — không thấy
  // tên thì về "chưa phân loại". → { imported, skipped }
  const importCollocations = useCallback(
    async (rows, deckIdByName = new Map()) => {
      const seen = new Set(collocations.map(collocationKey))
      const fresh = []
      for (const { deck, ...row } of rows) {
        const key = collocationKey(row)
        if (seen.has(key)) continue
        seen.add(key)
        fresh.push({ ...row, deck_id: (deck && deckIdByName.get(deck.toLowerCase())) || null })
      }
      let imported = 0
      for (let i = 0; i < fresh.length; i += BULK_CHUNK) {
        const added = await createCollocations(fresh.slice(i, i + BULK_CHUNK), { silent: true })
        if (added === null) break
        imported += added
      }
      return { imported, skipped: rows.length - imported }
    },
    [collocations, createCollocations],
  )

  const editCollocation = useCallback(
    async (id, patch) => {
      const { data, error } = await collocationsApi.updateCollocation(id, patch)
      if (error) {
        toast(i18n.t('data:collocations.updateFailed', { message: apiErrorMessage(error) }), 'error')
        return false
      }
      setCollocations((prev) => prev.map((c) => (c.id === id ? { ...c, ...data } : c)))
      toast(i18n.t('data:collocations.updated'), 'success')
      return true
    },
    [toast],
  )

  // Chấm một mục: lưu tiến trình FSRS + ghi nhật ký (tính vào mục tiêu ngày và chuỗi ngày học).
  // `source`: 'study' (thẻ ghi nhớ) hoặc 'quiz' (bài điền/chọn đáp án). Mất mạng → hàng đợi chung.
  const gradeCollocation = useCallback(
    async (id, { quality, source = 'study', ...srsFields }) => {
      setCollocations((prev) => prev.map((c) => (c.id === id ? { ...c, ...srsFields } : c)))
      const entry = { phrase_id: id, quality, source, reviewed_at: new Date().toISOString() }
      const { error } = await collocationsApi.updateCollocationProgress(id, srsFields)
      if (isNetworkError(error)) {
        queueCollocationGrade(id, srsFields)
        queueReview(entry)
        return true
      }
      if (error) {
        toast(i18n.t('data:collocations.gradeFailed', { message: apiErrorMessage(error) }), 'error')
        return false
      }
      const log = await reviewLogApi.insertReviewLogEntry(entry)
      if (isNetworkError(log.error)) queueReview(entry)
      return true
    },
    [toast, queueCollocationGrade, queueReview],
  )

  const removeCollocation = useCallback(
    async (id) => {
      const { error } = await collocationsApi.deleteCollocation(id)
      if (error) {
        toast(i18n.t('data:collocations.deleteFailed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      setCollocations((prev) => prev.filter((c) => c.id !== id))
      toast(i18n.t('data:collocations.deleted'), 'success')
    },
    [toast],
  )

  const value = useMemo(
    () => ({
      collocations,
      loaded,
      createCollocation,
      createCollocations,
      importCollocations,
      editCollocation,
      gradeCollocation,
      removeCollocation,
      refreshCollocations,
    }),
    [
      collocations,
      loaded,
      createCollocation,
      createCollocations,
      importCollocations,
      editCollocation,
      gradeCollocation,
      removeCollocation,
      refreshCollocations,
    ],
  )

  return <CollocationsContext.Provider value={value}>{children}</CollocationsContext.Provider>
}

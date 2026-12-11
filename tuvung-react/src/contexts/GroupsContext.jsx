import { useCallback, useEffect, useMemo, useState } from 'react'
import * as groupsApi from '../api/groupsApi'
import { useAuth } from './useAuth'
import { useToast } from './useToast'
import { useData } from './useData'
import { GroupsContext } from './useGroups'
import { toMemberStats } from '../lib/groupStats'
import { isSystemAdminUser } from '../lib/roles'
import { apiErrorMessage } from '../lib/apiErrors'
import i18n from '../i18n'

// Quản lý "Nhóm học tập": khung nhóm/thành viên/vai trò (tạo nhóm, tham gia bằng mã mời,
// xem/quản danh sách thành viên) + từ giai đoạn 3, tạo chủ đề dùng chung cho nhóm (bản thân
// chủ đề/từ nhóm được đọc/ghi qua DataContext — GET /decks và GET /words của BE đã gộp sẵn
// cả phần cá nhân lẫn phần nhóm theo quyền của người dùng).
export function GroupsProvider({ children }) {
  const { user } = useAuth()
  const toast = useToast()
  const { refreshAll: refreshWordsAndDecks } = useData()
  // Mỗi nhóm từ GET /groups đã kèm sẵn `my_role` và `members` (có email), được BE lọc theo
  // quyền: trưởng nhóm/super admin thấy cả nhóm, thành viên thường chỉ thấy chính mình.
  const [groups, setGroups] = useState([])
  const [loaded, setLoaded] = useState(false)

  const refreshGroups = useCallback(async () => {
    const { data, error } = await groupsApi.listGroups()
    // Mất mạng: dải "Đang ngoại tuyến" đã báo — không hiện thêm toast lỗi cho từng danh sách.
    if (!error) setGroups(data || [])
    else if (error.code !== 'network_error')
      toast(i18n.t('groups:toast.loadFailed', { message: apiErrorMessage(error) }), 'error')
    setLoaded(true)
    // toast ổn định suốt vòng đời app (useCallback trong ToastContext) — giống bản gốc.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (user) refreshGroups()
    else {
      setGroups([])
      setLoaded(false)
    }
  }, [user, refreshGroups])

  // Admin hoặc super admin toàn hệ thống: thấy và quản lý được mọi nhóm.
  const isSystemAdmin = isSystemAdminUser(user)

  const myGroups = useMemo(() => groups.map((g) => ({ ...g, myRole: g.my_role ?? undefined })), [groups])

  const roleByGroupId = useMemo(() => {
    const map = new Map()
    myGroups.forEach((g) => {
      if (g.myRole) map.set(g.id, g.myRole)
    })
    return map
  }, [myGroups])

  const membersByGroup = useCallback(
    (groupId) => (groups.find((g) => g.id === groupId)?.members || []).map((m) => ({ ...m, group_id: groupId })),
    [groups],
  )

  const createGroup = useCallback(
    async (name) => {
      const { data, error } = await groupsApi.createGroup(name)
      if (error) {
        toast(i18n.t('groups:toast.createFailed', { message: apiErrorMessage(error) }), 'error')
        return null
      }
      toast(i18n.t('groups:toast.created', { name: data.name, code: data.invite_code }), 'success')
      await refreshGroups()
      return data
    },
    [toast, refreshGroups],
  )

  const joinGroup = useCallback(
    async (code) => {
      const { data, error } = await groupsApi.joinGroup(code)
      if (error) {
        toast(i18n.t('groups:toast.joinFailed', { message: apiErrorMessage(error) }), 'error')
        return null
      }
      toast(i18n.t('groups:toast.joined', { name: data.name }), 'success')
      await refreshGroups()
      await refreshWordsAndDecks()
      return data
    },
    [toast, refreshGroups, refreshWordsAndDecks],
  )

  const renameGroup = useCallback(
    async (groupId, name) => {
      const { error } = await groupsApi.updateGroupName(groupId, name)
      if (error) {
        toast(i18n.t('groups:toast.renameFailed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, name } : g)))
    },
    [toast],
  )

  const regenerateInviteCode = useCallback(
    async (groupId) => {
      const { data, error } = await groupsApi.regenerateInviteCode(groupId)
      if (error) {
        toast(i18n.t('groups:toast.regenerateFailed', { message: apiErrorMessage(error) }), 'error')
        return null
      }
      setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, invite_code: data } : g)))
      toast(i18n.t('groups:toast.regenerated'), 'success')
      return data
    },
    [toast],
  )

  const leaveGroup = useCallback(
    async (groupId) => {
      const { error } = await groupsApi.deleteGroupMember(groupId, user.id)
      if (error) {
        toast(i18n.t('groups:toast.leaveFailed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      setGroups((prev) => prev.filter((g) => g.id !== groupId))
      toast(i18n.t('groups:toast.left'), 'success')
      await refreshWordsAndDecks()
    },
    [user, toast, refreshWordsAndDecks],
  )

  const removeMember = useCallback(
    async (groupId, targetUserId) => {
      const { error } = await groupsApi.deleteGroupMember(groupId, targetUserId)
      if (error) {
        toast(i18n.t('groups:toast.removeFailed', { message: apiErrorMessage(error) }), 'error')
        return
      }
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId ? { ...g, members: g.members.filter((m) => m.user_id !== targetUserId) } : g,
        ),
      )
      toast(i18n.t('groups:toast.removed'), 'success')
    },
    [toast],
  )

  const setMemberRole = useCallback(
    async (groupId, targetUserId, role) => {
      const { data, error } = await groupsApi.updateMemberRole(groupId, targetUserId, role)
      if (error) {
        toast(i18n.t('groups:toast.roleFailed', { message: apiErrorMessage(error) }), 'error')
        return false
      }
      setGroups((prev) => prev.map((g) => (g.id === groupId ? data : g)))
      toast(role === 'admin' ? i18n.t('groups:toast.madeAdmin') : i18n.t('groups:toast.madeMember'), 'success')
      return true
    },
    [toast],
  )

  // Dashboard: thống kê của thành viên HIỆN TẠI trên từ dùng chung của nhóm (BE tính gộp sẵn).
  // Lỗi → null (khác với [] = nhóm không có ai), để nơi gọi không hiện nhầm số liệu trống.
  const fetchGroupStats = useCallback(
    async (groupId) => {
      const { data, error } = await groupsApi.listGroupStats(groupId)
      if (error) {
        toast(i18n.t('groups:toast.statsFailed', { message: apiErrorMessage(error) }), 'error')
        return null
      }
      return (data || []).map(toMemberStats)
    },
    [toast],
  )

  const value = useMemo(
    () => ({
      loaded,
      groups: myGroups,
      isSystemAdmin,
      roleByGroupId,
      membersByGroup,
      createGroup,
      joinGroup,
      renameGroup,
      regenerateInviteCode,
      leaveGroup,
      removeMember,
      setMemberRole,
      fetchGroupStats,
      refreshGroups,
    }),
    [
      loaded,
      myGroups,
      isSystemAdmin,
      roleByGroupId,
      membersByGroup,
      createGroup,
      joinGroup,
      renameGroup,
      regenerateInviteCode,
      leaveGroup,
      removeMember,
      setMemberRole,
      fetchGroupStats,
      refreshGroups,
    ],
  )

  return <GroupsContext.Provider value={value}>{children}</GroupsContext.Provider>
}

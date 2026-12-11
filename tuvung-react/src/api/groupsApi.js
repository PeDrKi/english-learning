import { api } from './apiClient'

// Nhóm học tập. GET /groups trả sẵn mỗi nhóm kèm `my_role` và `members` (có email), đã lọc
// theo quyền người xem — thay cho việc đọc riêng groups/group_members/profiles rồi tự ghép.
export function listGroups() {
  return api.get('/groups')
}

export function createGroup(name) {
  return api.post('/groups', { name })
}

export function joinGroup(code) {
  return api.post('/groups/join', { code })
}

export function updateGroupName(groupId, name) {
  return api.patch(`/groups/${groupId}`, { name })
}

// data = chuỗi mã mời mới.
export async function regenerateInviteCode(groupId) {
  const { data, error } = await api.post(`/groups/${groupId}/invite-code`)
  return { data: data?.invite_code ?? null, error }
}

// Rời nhóm (userId = chính mình) hoặc mời thành viên ra.
export function deleteGroupMember(groupId, userId) {
  return api.del(`/groups/${groupId}/members/${userId}`)
}

// Đặt làm trưởng nhóm ('admin') hoặc hạ xuống thành viên ('member'). data = nhóm sau khi đổi.
export function updateMemberRole(groupId, userId, role) {
  return api.patch(`/groups/${groupId}/members/${userId}`, { role })
}

// Dashboard: thống kê học của từng thành viên hiện tại trên từ dùng chung của nhóm — BE đã tính
// gộp sẵn, mỗi thành viên 1 dòng (xem lib/groupStats.js).
export function listGroupStats(groupId) {
  return api.get(`/groups/${groupId}/stats`)
}

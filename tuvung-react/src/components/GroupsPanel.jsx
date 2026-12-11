import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ChevronUp, Pencil } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { useAuth } from '../contexts/useAuth'
import { useGroups } from '../contexts/useGroups'
import { useData } from '../contexts/useData'
import { useConfirm } from '../contexts/useConfirm'
import { useToast } from '../contexts/useToast'
import EmptyState from './EmptyState'
import PageHeader from './PageHeader'
import { LIMITS } from '../lib/limits'
import { systemRoleLabel } from '../lib/roles'
import { displayNameOf } from '../lib/userName'

const ROLE_LABEL_KEY = { admin: 'groups:roles.admin', member: 'groups:roles.member' }

export default function GroupsPanel() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const {
    groups,
    isSystemAdmin,
    membersByGroup,
    createGroup,
    joinGroup,
    renameGroup,
    regenerateInviteCode,
    leaveGroup,
    removeMember,
    setMemberRole,
  } = useGroups()
  const { decks, words, createGroupDeck } = useData()
  const confirmDialog = useConfirm()
  const toast = useToast()
  const [newGroupName, setNewGroupName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [renaming, setRenaming] = useState(null) // group đang đổi tên, hoặc null
  const [newDeckNameByGroup, setNewDeckNameByGroup] = useState({}) // groupId -> tên chủ đề đang gõ
  const [creatingDeckFor, setCreatingDeckFor] = useState(null) // groupId đang tạo chủ đề (chờ mạng), hoặc null

  async function handleCreate() {
    const name = newGroupName.trim()
    if (!name) return
    setBusy(true)
    const g = await createGroup(name)
    setBusy(false)
    if (g) setNewGroupName('')
  }

  async function handleJoin() {
    const code = joinCode.trim()
    if (!code) return
    setBusy(true)
    const g = await joinGroup(code)
    setBusy(false)
    if (g) setJoinCode('')
  }

  async function handleCopyCode(code) {
    try {
      await navigator.clipboard.writeText(code)
      toast(t('groups:invite.copied'), 'success')
    } catch {
      toast(t('groups:invite.copyFailed'), 'error')
    }
  }

  async function handleRegenerateCode(group) {
    const ok = await confirmDialog(
      t('groups:invite.regenerateConfirm.title'),
      t('groups:invite.regenerateConfirm.text', { code: group.invite_code }),
      { okLabel: t('groups:invite.regenerate') },
    )
    if (ok) regenerateInviteCode(group.id)
  }

  async function handleLeave(group) {
    const memberList = membersByGroup(group.id)
    const adminCount = memberList.filter((m) => m.role === 'admin').length
    const isOnlyAdmin = group.myRole === 'admin' && adminCount <= 1
    // Trưởng nhóm duy nhất phải chuyển quyền trước khi rời (BE cũng chặn — mã lỗi last_admin),
    // để nhóm không bị mất người quản lý.
    if (isOnlyAdmin && memberList.length > 1) {
      toast(t('groups:leave.onlyAdminBlocked'), 'error')
      return
    }
    const ok = await confirmDialog(
      t('groups:leave.confirmTitle', { name: group.name }),
      isOnlyAdmin ? t('groups:leave.lastMemberText') : t('groups:leave.rejoinText'),
      { okLabel: t('groups:leave.action'), danger: true },
    )
    if (ok) leaveGroup(group.id)
  }

  async function handleSetRole(group, member, role) {
    const who = displayNameOf(member) || member.user_id
    const ok = await confirmDialog(
      role === 'admin' ? t('groups:members.makeAdminConfirm.title') : t('groups:members.makeMemberConfirm.title'),
      role === 'admin'
        ? t('groups:members.makeAdminConfirm.text', { who, group: group.name })
        : t('groups:members.makeMemberConfirm.text', { who, group: group.name }),
      { okLabel: role === 'admin' ? t('groups:members.makeAdmin') : t('groups:members.makeMember') },
    )
    if (ok) setMemberRole(group.id, member.user_id, role)
  }

  async function handleCreateGroupDeck(groupId) {
    const name = (newDeckNameByGroup[groupId] || '').trim()
    if (!name || creatingDeckFor === groupId) return // chặn bấm đúp khi lệnh trước còn đang chờ mạng
    setCreatingDeckFor(groupId)
    try {
      const d = await createGroupDeck(name, groupId)
      if (d) setNewDeckNameByGroup((prev) => ({ ...prev, [groupId]: '' }))
    } finally {
      setCreatingDeckFor(null)
    }
  }

  async function handleRemoveMember(group, member) {
    const ok = await confirmDialog(
      t('groups:members.removeConfirm.title'),
      t('groups:members.removeConfirm.text', { who: displayNameOf(member) || member.user_id, group: group.name }),
      { okLabel: t('groups:members.removeConfirm.ok'), danger: true },
    )
    if (ok) removeMember(group.id, member.user_id)
  }

  return (
    <>
      <PageHeader
        title={
          <>
            {t('groups:header.title')}{' '}
            {isSystemAdmin && (
              <Badge
                variant="warning"
                className="ml-1 align-middle font-sans"
                title={t('groups:header.adminBadgeTitle', { role: systemRoleLabel(user.role).toLowerCase() })}
              >
                {user.is_super_admin ? '⭐' : '🛡️'} {systemRoleLabel(user.role)}
              </Badge>
            )}
          </>
        }
        description={t('groups:header.description')}
      />

      <div className="grid gap-4">
        {/* Máy tính: "Tạo nhóm" và "Tham gia" đứng cạnh nhau thay vì 2 ô nhập kéo dài hết màn hình. */}
        <Card className="@3xl/main:grid @3xl/main:grid-cols-2 @3xl/main:gap-6">
          <Field>
            <Label htmlFor="group-create-name">{t('groups:create.label')}</Label>
            <div className="flex gap-2">
              <Input
                id="group-create-name"
                maxLength={LIMITS.groupName}
                placeholder={t('groups:create.placeholder')}
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
              <Button disabled={busy} onClick={handleCreate}>
                {t('common:actions.create')}
              </Button>
            </div>
          </Field>
          <Field>
            <Label htmlFor="group-join-code">{t('groups:join.label')}</Label>
            <div className="flex gap-2">
              <Input
                id="group-join-code"
                placeholder={t('groups:join.placeholder')}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
              />
              <Button variant="outline" disabled={busy} onClick={handleJoin}>
                {t('groups:join.submit')}
              </Button>
            </div>
          </Field>
        </Card>

        {groups.length === 0 ? (
          <EmptyState icon="👥" title={t('groups:empty.title')} sub={t('groups:empty.sub')} />
        ) : (
          groups.map((g) => {
            const isAdmin = g.myRole === 'admin' || isSystemAdmin
            const memberList = isAdmin ? membersByGroup(g.id) : []
            const groupDecks = decks.filter((d) => d.group_id === g.id && !d.followed)
            return (
              <Card key={g.id}>
                <div className="flex items-start justify-between gap-2.5">
                  <div className="grid min-w-0 gap-1.5">
                    <CardTitle as="h2" className="break-words">
                      {g.name}
                    </CardTitle>
                    <Badge variant={g.myRole === 'admin' ? 'warning' : 'outline'}>
                      {g.myRole
                        ? t(ROLE_LABEL_KEY[g.myRole])
                        : t('groups:roles.viewingAs', { role: systemRoleLabel(user.role).toLowerCase() })}
                    </Badge>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {isAdmin && (
                      <Button
                        variant="outline"
                        size="icon-sm"
                        title={t('groups:rename.title')}
                        aria-label={t('groups:rename.ariaLabel', { name: g.name })}
                        onClick={() => setRenaming(g)}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                    )}
                    {g.myRole && (
                      <Button variant="outline-destructive" size="sm" onClick={() => handleLeave(g)}>
                        {t('groups:leave.action')}
                      </Button>
                    )}
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-lg border bg-muted/50 px-3 py-2.5">
                    <span className="text-[13px] text-muted-foreground">{t('groups:invite.label')}</span>
                    <code className="font-mono text-sm font-bold tracking-wide break-all">{g.invite_code}</code>
                    <Button variant="outline" size="sm" onClick={() => handleCopyCode(g.invite_code)}>
                      {t('common:actions.copy')}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleRegenerateCode(g)}>
                      {t('groups:invite.regenerate')}
                    </Button>
                  </div>
                )}

                {isAdmin && (
                  <section className="grid gap-2">
                    <h3 className="text-[13px] font-semibold text-muted-foreground">
                      {t('groups:members.heading', { total: memberList.length })}
                    </h3>
                    {/* 1 bộ markup cho cả 2 cỡ màn: dưới 640px mỗi dòng thành 1 khối xếp dọc (nút
                        xuống hàng riêng), từ 640px trở lên là bảng thật. */}
                    <Table containerClassName="rounded-lg border" className="block sm:table">
                      <TableHeader className="sr-only">
                        <TableRow>
                          <TableHead>{t('groups:members.colMember')}</TableHead>
                          <TableHead>{t('groups:members.colRole')}</TableHead>
                          <TableHead>{t('groups:members.colActions')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="block sm:table-row-group">
                        {memberList.map((m) => (
                          <TableRow
                            key={m.user_id}
                            className="flex flex-wrap items-center gap-x-2.5 gap-y-2 px-3 py-2.5 sm:table-row sm:p-0"
                          >
                            <TableCell className="block min-w-0 flex-1 p-0 break-words sm:table-cell sm:px-3 sm:py-2">
                              <MemberName member={m} you={m.user_id === user.id} />
                            </TableCell>
                            <TableCell className="block p-0 sm:table-cell sm:px-3 sm:py-2">
                              <Badge variant={m.role === 'admin' ? 'warning' : 'outline'}>
                                {t(ROLE_LABEL_KEY[m.role])}
                              </Badge>
                            </TableCell>
                            <TableCell
                              className={cn(
                                'w-full p-0 sm:table-cell sm:w-auto sm:px-3 sm:py-2',
                                m.user_id === user.id ? 'hidden' : 'block',
                              )}
                            >
                              {m.user_id !== user.id && (
                                <div className="flex flex-wrap gap-2 sm:justify-end">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleSetRole(g, m, m.role === 'admin' ? 'member' : 'admin')}
                                  >
                                    {m.role === 'admin'
                                      ? t('groups:members.makeMember')
                                      : t('groups:members.makeAdmin')}
                                  </Button>
                                  <Button
                                    variant="outline-destructive"
                                    size="sm"
                                    onClick={() => handleRemoveMember(g, m)}
                                  >
                                    {t('groups:members.remove')}
                                  </Button>
                                </div>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </section>
                )}

                <section className="grid gap-2">
                  <h3 className="text-[13px] font-semibold text-muted-foreground">
                    {t('groups:decks.heading', { total: groupDecks.length })}
                  </h3>
                  {groupDecks.length === 0 ? (
                    <p className="text-[13px] text-muted-foreground">
                      {isAdmin ? t('groups:decks.emptyAdmin') : t('groups:decks.emptyMember')}
                    </p>
                  ) : (
                    <ul className="divide-y rounded-lg border">
                      {groupDecks.map((d) => {
                        const count = words.filter((w) => w.deck_id === d.id).length
                        return (
                          <li className="flex items-center gap-3 px-3 py-2.5" key={d.id}>
                            <span className="size-3 shrink-0 rounded-full" style={{ background: d.color }} />
                            <span className="min-w-0 flex-1 text-sm font-semibold break-words">{d.name}</span>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {t('groups:decks.wordCount', { count })}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  {isAdmin && (
                    <div className="flex gap-2">
                      <Input
                        aria-label={t('groups:decks.placeholder')}
                        placeholder={t('groups:decks.placeholder')}
                        maxLength={LIMITS.deckName}
                        value={newDeckNameByGroup[g.id] || ''}
                        onChange={(e) => setNewDeckNameByGroup((prev) => ({ ...prev, [g.id]: e.target.value }))}
                        onKeyDown={(e) => e.key === 'Enter' && handleCreateGroupDeck(g.id)}
                      />
                      <Button onClick={() => handleCreateGroupDeck(g.id)} loading={creatingDeckFor === g.id}>
                        {t('groups:decks.create')}
                      </Button>
                    </div>
                  )}
                </section>

                {isAdmin && groupDecks.length > 0 && (
                  <GroupProgressSection groupId={g.id} memberList={memberList} currentUserId={user.id} />
                )}
              </Card>
            )
          })
        )}
      </div>

      {renaming && (
        <RenameGroupModal
          group={renaming}
          onClose={() => setRenaming(null)}
          onSave={(name) => {
            renameGroup(renaming.id, name)
            setRenaming(null)
          }}
        />
      )}
    </>
  )
}

// Dashboard tiến độ — chỉ hiện cho trưởng nhóm/admin/super admin. Số liệu do BE tính gộp sẵn
// (GET /groups/:id/stats), chỉ trên từ trong chủ đề DÙNG CHUNG của nhóm — không bao giờ đụng tới
// từ vựng cá nhân của ai. Tải "lười" (chỉ gọi máy chủ khi bấm mở), vì ít khi cần xem ngay.
function GroupProgressSection({ groupId, memberList, currentUserId }) {
  const { t } = useTranslation()
  const { fetchGroupStats } = useGroups()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [stats, setStats] = useState(null) // null = chưa tải được lần nào

  async function handleToggle() {
    if (!open && stats === null) {
      setLoading(true)
      const loaded = await fetchGroupStats(groupId) // null nếu lỗi → lần bấm sau thử tải lại
      setLoading(false)
      if (loaded === null) return
      setStats(loaded)
    }
    setOpen((o) => !o)
  }

  const statsByUserId = new Map((stats || []).map((s) => [s.userId, s]))

  return (
    <section className="grid gap-2">
      <Separator className="mb-2" />
      <Button variant="ghost" size="sm" className="justify-self-start" onClick={handleToggle} disabled={loading}>
        {loading ? (
          t('common:status.loading')
        ) : open ? (
          <>
            {t('groups:progress.hide')} <ChevronUp aria-hidden="true" />
          </>
        ) : (
          <>
            {t('groups:progress.show')} <ChevronDown aria-hidden="true" />
          </>
        )}
      </Button>
      <p className="text-xs leading-relaxed text-muted-foreground">{t('groups:progress.note')}</p>
      {open && (
        // Dưới 640px bảng 5 cột không đọc nổi: mỗi thành viên thành 1 khối 2 cột, nhãn cột hiện
        // ngay trên từng số (hàng tiêu đề ẩn đi).
        <Table
          aria-label={t('groups:progress.tableLabel')}
          containerClassName="rounded-lg border"
          className="block sm:table"
        >
          <TableHeader className="hidden bg-muted/50 sm:table-header-group">
            <TableRow>
              <TableHead className="px-3">{t('groups:progress.colMember')}</TableHead>
              <TableHead className="px-3">{t('groups:progress.colLearned')}</TableHead>
              <TableHead className="px-3">{t('groups:progress.colDue')}</TableHead>
              <TableHead className="px-3">{t('groups:progress.colQuiz')}</TableHead>
              <TableHead className="px-3">{t('groups:progress.colLastReview')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="block sm:table-row-group">
            {memberList.map((m) => {
              const s = statsByUserId.get(m.user_id)
              return (
                <TableRow key={m.user_id} className="grid grid-cols-2 gap-x-3 gap-y-2 px-3 py-2.5 sm:table-row sm:p-0">
                  <TableCell className="col-span-2 block p-0 font-semibold break-words sm:table-cell sm:px-3 sm:py-2 sm:font-normal">
                    <MemberName member={m} you={m.user_id === currentUserId} />
                  </TableCell>
                  <StatCell label={t('groups:progress.colLearned')}>
                    {s ? `${s.started}/${s.totalWords}` : '…'}
                  </StatCell>
                  <StatCell label={t('groups:progress.colDue')}>{s ? s.due : '…'}</StatCell>
                  <StatCell label={t('groups:progress.colQuiz')}>
                    {s
                      ? s.quizPct === null
                        ? t('groups:progress.quizNone')
                        : `${s.quizPct}% (${s.quizCorrect}/${s.quizCorrect + s.quizWrong})`
                      : '…'}
                  </StatCell>
                  <StatCell label={t('groups:progress.colLastReview')}>
                    {s ? formatLastActive(s.lastReviewedAt, t) : '…'}
                  </StatCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </section>
  )
}

// 1 ô số liệu: nhãn cột chỉ hiện ở bố cục xếp dọc (di động), nơi hàng tiêu đề của bảng bị ẩn.
function StatCell({ label, children }) {
  return (
    <TableCell className="block p-0 text-[13px] break-words sm:table-cell sm:px-3 sm:py-2">
      <span className="block text-xs text-muted-foreground sm:hidden">{label}</span>
      {children}
    </TableCell>
  )
}

function formatLastActive(ms, t) {
  if (!ms) return t('groups:progress.neverStudied')
  const diff = Date.now() - ms
  if (diff < 60 * 60 * 1000) return t('groups:progress.minutesAgo', { count: Math.max(1, Math.round(diff / 60000)) })
  if (diff < 24 * 60 * 60 * 1000) return t('groups:progress.hoursAgo', { count: Math.round(diff / 3600000) })
  return t('groups:progress.daysAgo', { count: Math.round(diff / 86400000) })
}

function RenameGroupModal({ group, onClose, onSave }) {
  const { t } = useTranslation()
  const [name, setName] = useState(group.name)

  function handleSubmit(e) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || trimmed === group.name) {
      onClose()
      return
    }
    onSave(trimmed)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {/* Không có dòng mô tả — tiêu đề đã đủ nghĩa; báo rõ cho Radix để không cảnh báo thiếu mô tả. */}
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t('groups:rename.title')}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={handleSubmit}>
          <Field>
            <Label htmlFor="rename-group-input">{t('groups:rename.nameLabel')}</Label>
            <Input
              id="rename-group-input"
              maxLength={LIMITS.groupName}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit">{t('common:actions.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// Tên thành viên: tên hiển thị nếu đã đặt (kèm email nhỏ bên dưới để trưởng nhóm phân biệt
// người trùng tên), không thì email.
function MemberName({ member, you }) {
  const { t } = useTranslation()
  return (
    <>
      {displayNameOf(member) || member.user_id}
      {you && t('groups:youSuffix')}
      {member.display_name && member.email && (
        <span className="block text-[13px] font-normal text-muted-foreground">{member.email}</span>
      )}
    </>
  )
}

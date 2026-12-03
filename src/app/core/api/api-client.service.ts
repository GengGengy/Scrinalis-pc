/* =============================================================================
 * ApiClient —— 类型化 HTTP 请求层。
 *
 * 端点逐条对应《Scrinalis-02-实现方案与架构设计.md》v2.3 §3.8（138 行端点表）。
 * 约束（§1.3 / §1.7）：
 *  - 请求体 / query / header 一律不携带 orgKey（组织由服务端从会话解析）；
 *  - 分页只认 cursor/size/withTotal；withTotal 仅 10 类列表允许；
 *  - Idempotency-Key 仅限 §1.7.8 的 7 个写端点，UUID v7 由调用方生成；
 *  - 409 PAGE_VERSION_CONFLICT 的 details.blockDiff 走冲突流程，不进 toast。
 * ============================================================================= */
import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  Attachment, AuditEntry, Comment, ConflictPayload, CursorPage, DraftSummary,
  Group, InvitationItem, Label, MeInfo, Member, NotificationItem, Org,
  PageDetail, PageSummary, PageVersion, RecentItem, RequestOptions,
  SearchHit, SpaceDetail, SpaceSummary, SysAdminRow, SysOrgRow, SysOverview,
  SysUserRow, TemplateSummary, TrashItem,
} from './api-types';

@Injectable({ providedIn: 'root' })
// TODO(api)：与后端联调时，如路径 / 字段与实现有出入，只改本文件（页面与 Store 不动）；
// 每个端点的请求/响应 DTO 见 api-types.ts，契约出处 02 v2.3 §3.8。
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  /* ------------------------------------------------------------- 基础请求 */
  request<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, opt: RequestOptions = {}): Observable<T> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(opt.query ?? {})) {
      if (v !== undefined && v !== '') params = params.set(k, String(v));
    }
    const headers: Record<string, string> = {};
    if (opt.idempotencyKey) headers['Idempotency-Key'] = opt.idempotencyKey;
    return this.http.request<T>(method, `${this.base}${path}`, {
      params,
      body: opt.body,
      headers,
      withCredentials: true, // refresh cookie __Host-scr_rt（Path=/，02 §3.2）
    });
  }

  get<T>(path: string, opt: RequestOptions = {}): Observable<T> { return this.request<T>('GET', path, opt); }
  post<T>(path: string, body?: unknown, opt: RequestOptions = {}): Observable<T> { return this.request<T>('POST', path, { ...opt, body }); }
  put<T>(path: string, body?: unknown, opt: RequestOptions = {}): Observable<T> { return this.request<T>('PUT', path, { ...opt, body }); }
  patch<T>(path: string, body?: unknown, opt: RequestOptions = {}): Observable<T> { return this.request<T>('PATCH', path, { ...opt, body }); }
  delete<T>(path: string, opt: RequestOptions = {}): Observable<T> { return this.request<T>('DELETE', path, opt); }

  /* ------------------------------------------------------------- 3.8.1 鉴权 */
  login(body: { email: string; password: string; rememberMe: boolean }) { return this.post<{ next: string }>('/auth/login', body, { silent: true }); }
  register(body: { email: string; password: string; displayName: string; agreedTermsVersion: string }) { return this.post<{ next: string }>('/auth/register', body, { silent: true }); }
  verifyEmail(body: { token: string }) { return this.post<{ next: 'default-home' }>('/auth/verify-email', body, { silent: true }); }
  resendVerification(body: { email: string }) { return this.post<void>('/auth/resend-verification', body); }
  forgotPassword(body: { email: string }) { return this.post<void>('/auth/forgot-password', body); }
  resetPassword(body: { token: string; newPassword: string }) { return this.post<void>('/auth/reset-password', body, { silent: true }); }
  logout() { return this.post<void>('/auth/logout'); }
  refreshToken() { return this.post<{ accessToken: string; expiresIn: number }>('/auth/refresh', {}, { silent: true }); }
  /** ORG_CONTEXT_STALE 重建组织上下文（02 v2.1+）。 */
  switchOrgContext(orgKey: string) { return this.post<{ accessToken: string }>('/auth/org-context', { orgKey }, { silent: true }); }

  /* ------------------------------------------------------------- 3.8.2 我 */
  me() { return this.get<MeInfo>('/me'); }
  meHome() { return this.get<{ orgKey: string; orgName: string; spaceKey: string | null; spaceName: string | null }>('/me/home'); }
  updateMe(body: { displayName?: string; defaultOrgKey?: string; avatarFileId?: string; email?: string }) { return this.patch<MeInfo>('/me', body); }
  changePassword(body: { oldPassword: string; newPassword: string }) { return this.post<void>('/auth/change-password', body, { silent: true }); }
  deactivateMe(body: { confirmText: string; reason?: string }) { return this.post<void>('/me/deactivate', body, { silent: true }); }
  acceptTerms(body: { version: string }) { return this.post<void>('/me/terms-acceptance', body); }
  updateTemplate(orgKey: string, templateId: string, body: { name?: string; description?: string }) { return this.patch<TemplateSummary>(`/orgs/${orgKey}/templates/${templateId}`, body, { silent: true }); }
  myOrgs() { return this.get<CursorPage<Org>>('/me/orgs'); }
  myInvitations() { return this.get<CursorPage<InvitationItem>>('/me/org-invitations'); }
  acceptInvitation(id: string) { return this.post<{ orgKey: string }>(`/org-invitations/${id}/accept`, {}); }
  declineInvitation(id: string) { return this.delete<void>(`/org-invitations/${id}`); }
  myRecents(query: { cursor?: string; size?: number }) { return this.get<CursorPage<RecentItem>>('/me/recents', { query }); }
  clearRecents() { return this.delete<void>('/me/recents'); }
  myFavorites(query: { cursor?: string; size?: number }) { return this.get<CursorPage<PageSummary>>('/me/favorites', { query }); }
  myDrafts(orgKey: string) { return this.get<CursorPage<DraftSummary>>(`/orgs/${orgKey}/drafts`); }
  exportMyData() { return this.post<{ taskId: string }>('/me/export', {}); }

  /* ------------------------------------------------------------- 3.8.3 组织 */
  createOrg(body: { name: string; orgKey: string }, idempotencyKey: string) { return this.post<{ orgKey: string; status: string }>('/orgs', body, { idempotencyKey }); }
  orgStatus(orgKey: string) { return this.get<{ status: string; steps: Array<{ key: string; done: boolean }> }>(`/orgs/${orgKey}/status`); }
  orgDetail(orgKey: string) { return this.get<Org & { description: string; memberCount: number; spaceCount: number; pageCount: number; defaultSpaceKey: string | null }>(`/orgs/${orgKey}`); }
  updateOrg(orgKey: string, body: { name?: string; description?: string; defaultPermissionBaseline?: string; retentionDays?: number }) { return this.patch<Org>(`/orgs/${orgKey}`, body); }
  orgOnboarding(orgKey: string) { return this.get<{ steps: Array<{ key: string; done: boolean; label: string }>; skipped: boolean }>(`/orgs/${orgKey}/onboarding`); }
  skipOnboarding(orgKey: string) { return this.post<void>(`/orgs/${orgKey}/onboarding/skip`, {}); }
  leaveOrg(orgKey: string) { return this.delete<void>(`/orgs/${orgKey}/membership`); }

  /* ------------------------------------------------------------- 3.8.4 空间 */
  listSpaces(orgKey: string, query: { withTotal?: boolean; cursor?: string; size?: number; includeArchived?: boolean }) { return this.get<CursorPage<SpaceSummary>>(`/orgs/${orgKey}/spaces`, { query }); }
  spaceDetail(orgKey: string, spaceKey: string) { return this.get<SpaceDetail>(`/orgs/${orgKey}/spaces/${spaceKey}`); }
  createSpace(orgKey: string, body: { name: string; spaceKey: string; type: string; description?: string }, idempotencyKey: string) { return this.post<SpaceSummary>(`/orgs/${orgKey}/spaces`, body, { idempotencyKey, silent: true }); }
  updateSpace(orgKey: string, spaceKey: string, body: { name?: string; description?: string }) { return this.patch<SpaceDetail>(`/orgs/${orgKey}/spaces/${spaceKey}`, body); }
  archiveSpace(orgKey: string, spaceKey: string) { return this.post<void>(`/orgs/${orgKey}/spaces/${spaceKey}/archive`, {}); }
  unarchiveSpace(orgKey: string, spaceKey: string) { return this.delete<void>(`/orgs/${orgKey}/spaces/${spaceKey}/archive`); }
  deleteSpace(orgKey: string, spaceKey: string) { return this.delete<void>(`/orgs/${orgKey}/spaces/${spaceKey}?confirm=true`); }
  setDefaultSpace(orgKey: string, spaceKey: string) { return this.post<void>(`/orgs/${orgKey}/spaces/${spaceKey}/set-default`, {}); }
  spaceTree(orgKey: string, spaceKey: string, includeArchived = false) { return this.get<{ items: unknown[] }>(`/orgs/${orgKey}/spaces/${spaceKey}/tree${includeArchived ? '?includeArchived=true' : ''}`); }
  toggleStar(orgKey: string, spaceKey: string) { return this.put<void>(`/orgs/${orgKey}/spaces/${spaceKey}/star`); }

  /* ------------------------------------------------------------- 3.8.5 页面 */
  listPages(orgKey: string, spaceKey: string, query: { cursor?: string; size?: number }) { return this.get<CursorPage<PageSummary>>(`/orgs/${orgKey}/spaces/${spaceKey}/pages`, { query }); }
  pageDetail(pageId: string) { return this.get<PageDetail>(`/pages/${pageId}`); }
  createPage(spaceId: string, body: { title: string; permissionMode: 'inherit' | 'custom'; grants?: Array<{ subjectType: 'user' | 'group'; subjectId: string; actions: string[] }> }, idempotencyKey: string) { return this.post<PageSummary>(`/spaces/${spaceId}/pages`, body, { idempotencyKey }); }
  renamePage(pageId: string, title: string) { return this.patch<PageSummary>(`/pages/${pageId}`, { title }); }
  movePage(pageId: string, body: { targetPageId?: string; targetSpaceId?: string; position: 'first-child' | 'after' }) { return this.post<void>(`/pages/${pageId}/move`, body, { silent: true }); }
  copyPage(pageId: string, body: { targetSpaceId: string; withComments: boolean; withAttachments: boolean }, idempotencyKey: string) { return this.post<PageSummary>(`/pages/${pageId}/copy`, body, { idempotencyKey }); }
  deleteImpact(pageId: string) { return this.get<{ childPageCount: number; attachmentCount: number; commentCount: number; linkCount: number }>(`/pages/${pageId}/delete-impact`); }
  deletePage(pageId: string) { return this.delete<void>(`/pages/${pageId}`); }
  publish(pageId: string) { return this.post<PageDetail>(`/pages/${pageId}/publish`, {}); }
  rollback(pageId: string, body: { targetVersion: number; note: string }) { return this.post<void>(`/pages/${pageId}/rollback`, body); }

  /* 草稿与冲突（整页乐观锁） */
  getDraft(pageId: string) { return this.get<{ baseVersion: number; blocks: unknown[]; conflict: boolean }>(`/pages/${pageId}/draft`); }
  putDraft(pageId: string, body: { baseVersion: number; blocks: unknown[] }) { return this.put<{ savedAt: string }>(`/pages/${pageId}/draft`, body, { silent: true }); }
  resolveConflict(pageId: string, body: { strategy: 'per-block' | 'mine' | 'theirs'; blockChoices?: Array<{ blockId: string; choose: 'mine' | 'theirs' }> }) { return this.post<{ blocks: unknown[] }>(`/pages/${pageId}/conflict/resolve`, body); }

  /* ------------------------------------------------------------- 3.8.6 评论 / 附件 / 版本 */
  listComments(pageId: string) { return this.get<CursorPage<Comment>>(`/pages/${pageId}/comments`); }
  addComment(pageId: string, body: { body: string; anchorText?: string }, idempotencyKey: string) { return this.post<Comment>(`/pages/${pageId}/comments`, body, { idempotencyKey, silent: true }); }
  resolveComment(pageId: string, commentId: string, resolved: boolean) { return this.put<Comment>(`/pages/${pageId}/comments/${commentId}`, { state: resolved ? 'resolved' : 'open' }); }
  deleteComment(pageId: string, commentId: string) { return this.delete<void>(`/pages/${pageId}/comments/${commentId}`); }

  attachmentInit(pageId: string, body: { fileName: string; sizeBytes: number; contentType: string }) { return this.post<{ uploadUrl: string; uploadId: string; chunkSize: number }>(`/pages/${pageId}/attachments/init`, body, { silent: true }); }
  attachmentComplete(pageId: string, body: { uploadId: string }) { return this.post<Attachment>(`/pages/${pageId}/attachments/complete`, body); }
  listAttachments(pageId: string) { return this.get<CursorPage<Attachment>>(`/pages/${pageId}/attachments`); }
  deleteAttachment(pageId: string, attachmentId: string) { return this.delete<void>(`/pages/${pageId}/attachments/${attachmentId}`); }

  listVersions(pageId: string) { return this.get<CursorPage<PageVersion>>(`/pages/${pageId}/versions`); }
  versionDiff(pageId: string, from: number, to: number) { return this.get<{ blocks: unknown[]; oversized: boolean; taskId?: string }>(`/pages/${pageId}/versions/diff`, { query: { from, to } }); }

  /* 权限（新建页面即设权限 = create 带 grants；后续增量 PUT） */
  pageHead(pageId: string) { return this.get<{ permissions: Array<{ subjectType: string; subjectId: string; subjectName: string; actions: string[]; source: 'inherit' | 'self' }>; canView: boolean; canEdit: boolean; canManage: boolean }>(`/pages/${pageId}/head`); }
  putPermissions(pageId: string, body: { add?: Array<{ subjectType: string; subjectId: string; actions: string[] }>; remove?: Array<{ subjectType: string; subjectId: string }> }) { return this.put<void>(`/pages/${pageId}/permissions`, body, { silent: true }); }

  /* ------------------------------------------------------------- 3.8.7 搜索 / 通知 */
  searchSuggestions(orgKey: string, q: string) { return this.get<{ items: Array<{ pageId: string; title: string; spaceName: string }> }>(`/orgs/${orgKey}/search/suggest`, { query: { q } }); }
  search(orgKey: string, query: { q: string; cursor?: string; size?: number; withTotal?: boolean; spaceKey?: string; label?: string; includeArchived?: boolean }) { return this.get<CursorPage<SearchHit>>(`/orgs/${orgKey}/search`, { query }); }

  notifications(query: { filter?: string; cursor?: string; size?: number }) { return this.get<CursorPage<NotificationItem>>('/notifications', { query }); }
  markNotificationRead(id: string) { return this.put<void>(`/notifications/${id}/read`); }
  markAllNotificationsRead() { return this.post<void>('/notifications/read-all', {}); }
  unreadCount() { return this.get<{ count: number }>('/notifications/unread-count'); }
  notificationPrefs() { return this.get<Record<string, boolean | string>>('/me/notification-prefs'); }
  updateNotificationPrefs(body: Record<string, boolean | string>) { return this.put<Record<string, boolean | string>>('/me/notification-prefs', body); }

  /* ------------------------------------------------------------- 3.8.8 标签 / 模板 / 收藏 */
  listLabels(orgKey: string, query: { withTotal?: boolean; cursor?: string }) { return this.get<CursorPage<Label>>(`/orgs/${orgKey}/labels`, { query }); }
  createLabel(orgKey: string, body: { name: string }, idempotencyKey: string) { return this.post<Label>(`/orgs/${orgKey}/labels`, body, { idempotencyKey, silent: true }); }
  renameLabel(orgKey: string, labelId: string, name: string) { return this.patch<Label>(`/orgs/${orgKey}/labels/${labelId}`, { name }); }
  deleteLabel(orgKey: string, labelId: string) { return this.delete<void>(`/orgs/${orgKey}/labels/${labelId}`); }
  mergeLabel(orgKey: string, labelId: string, intoId: string) { return this.post<void>(`/orgs/${orgKey}/labels/${labelId}/merge`, { intoId }); }

  listTemplates(orgKey: string, spaceKey?: string) { return this.get<CursorPage<TemplateSummary>>(spaceKey ? `/orgs/${orgKey}/spaces/${spaceKey}/templates` : `/orgs/${orgKey}/templates`); }
  createTemplate(orgKey: string, body: { name: string; description?: string; sourcePageId?: string }, idempotencyKey: string) { return this.post<TemplateSummary>(`/orgs/${orgKey}/templates`, body, { idempotencyKey }); }
  createPageFromTemplate(orgKey: string, templateId: string, body: { spaceId: string; title: string }, idempotencyKey: string) { return this.post<PageSummary>(`/orgs/${orgKey}/templates/${templateId}/instantiate`, body, { idempotencyKey }); }

  togglePageStar(pageId: string) { return this.put<void>(`/pages/${pageId}/star`); }

  /* ------------------------------------------------------------- 3.8.9 组织管理 */
  listMembers(orgKey: string, query: { withTotal?: boolean; cursor?: string; size?: number }) { return this.get<CursorPage<Member>>(`/orgs/${orgKey}/members`, { query }); }
  changeMemberRole(orgKey: string, userId: string, role: 'Admin' | 'Member') { return this.put<Member>(`/orgs/${orgKey}/members/${userId}`, { role }, { silent: true }); }
  removeMember(orgKey: string, userId: string) { return this.delete<void>(`/orgs/${orgKey}/members/${userId}`, { silent: true }); }
  inviteMember(orgKey: string, body: { email: string; role: 'Admin' | 'Member' }, idempotencyKey: string) { return this.post<void>(`/orgs/${orgKey}/invitations`, body, { idempotencyKey, silent: true }); }
  listGroups(orgKey: string) { return this.get<CursorPage<Group>>(`/orgs/${orgKey}/groups`); }
  createGroup(orgKey: string, body: { name: string; description?: string }, idempotencyKey: string) { return this.post<Group>(`/orgs/${orgKey}/groups`, body, { idempotencyKey }); }
  groupMembers(orgKey: string, groupId: string) { return this.get<CursorPage<Member>>(`/orgs/${orgKey}/groups/${groupId}/members`); }
  addGroupMember(orgKey: string, groupId: string, userId: string) { return this.post<void>(`/orgs/${orgKey}/groups/${groupId}/members`, { userId }); }
  removeGroupMember(orgKey: string, groupId: string, userId: string) { return this.delete<void>(`/orgs/${orgKey}/groups/${groupId}/members/${userId}`); }
  orgAuditLogs(orgKey: string, query: { cursor?: string; size?: number; withTotal?: boolean; actor?: string; action?: string; from?: string; to?: string }) { return this.get<CursorPage<AuditEntry>>(`/orgs/${orgKey}/audit-logs`, { query }); }
  exportOrgAudit(orgKey: string, body: { from?: string; to?: string }) { return this.post<{ taskId: string }>(`/orgs/${orgKey}/audit-logs/export`, body); }
  exportTask(taskId: string) { return this.get<{ state: 'pending' | 'done' | 'failed'; downloadUrl?: string }>(`/exports/${taskId}`); }

  /* 回收站 */
  orgTrash(orgKey: string, query: { cursor?: string; size?: number }) { return this.get<CursorPage<TrashItem>>(`/orgs/${orgKey}/trash`, { query }); }
  spaceTrash(orgKey: string, spaceKey: string, query: { cursor?: string; size?: number }) { return this.get<CursorPage<TrashItem>>(`/orgs/${orgKey}/spaces/${spaceKey}/trash`, { query }); }
  restoreTrashItem(orgKey: string, itemId: string, spaceKey?: string) { return this.post<void>(`/orgs/${orgKey}/trash/${itemId}/restore`, { spaceKey }, { silent: true }); }
  purgeTrashItem(orgKey: string, itemId: string, confirmTitle: string) { return this.delete<void>(`/orgs/${orgKey}/trash/${itemId}`, { body: { confirmTitle } }); }
  dissolveOrg(orgKey: string, confirmName: string) { return this.post<void>(`/orgs/${orgKey}/dissolution`, { confirmName }); }

  /* ------------------------------------------------------------- 3.8.10 平台控制台（系统管理员） */
  sysOverview() { return this.get<SysOverview>('/sys/overview'); }
  sysOrgs(query: { query?: string; status?: string; cursor?: string; size?: number; withTotal?: boolean }) { return this.get<CursorPage<SysOrgRow>>('/sys/orgs', { query }); }
  sysOrgDetail(orgKey: string) { return this.get<SysOrgRow & { recentAudit: AuditEntry[]; description: string }>(`/sys/orgs/${orgKey}`); }
  sysSuspendOrg(orgKey: string, reason: string) { return this.post<void>(`/sys/orgs/${orgKey}/suspend`, { reason }); }
  sysRestoreOrg(orgKey: string, reason: string) { return this.post<void>(`/sys/orgs/${orgKey}/restore`, { reason }); }
  sysSetDefaultOrg(orgKey: string, reason: string) { return this.post<void>(`/sys/orgs/${orgKey}/set-default`, { reason }); }
  sysUsers(query: { query?: string; status?: string; cursor?: string; size?: number }) { return this.get<CursorPage<SysUserRow>>('/sys/users', { query }); }
  sysUserDetail(userId: string) { return this.get<SysUserRow & { orgs: Array<{ orgKey: string; orgName: string; role: string }> }>(`/sys/users/${userId}`); }
  sysDisableUser(userId: string, reason: string) { return this.post<void>(`/sys/users/${userId}/disable`, { reason }); }
  sysEnableUser(userId: string, reason: string) { return this.post<void>(`/sys/users/${userId}/enable`, { reason }); }
  sysRevokeSessions(userId: string) { return this.post<void>(`/sys/users/${userId}/revoke-sessions`, {}); }
  sysAuditLogs(query: { orgKey?: string; actorUserId?: string; action?: string; from?: string; to?: string; cursor?: string; size?: number; withTotal?: boolean }) { return this.get<CursorPage<AuditEntry>>('/sys/audit-logs', { query }); }
  sysExportAudit(body: { from?: string; to?: string }) { return this.post<{ taskId: string }>('/sys/audit-logs/export', body); }
  sysAdmins() { return this.get<CursorPage<SysAdminRow>>('/sys/admins'); }
  sysGrantAdmin(body: { userId: string; reason: string }) { return this.post<void>('/sys/admins', body, { silent: true }); }
  sysRevokeAdmin(userId: string, reason: string) { return this.delete<void>(`/sys/admins/${userId}`, { body: { reason }, silent: true }); }

  /* ------------------------------------------------------------- 冲突类型辅助 */
  /** 409 冲突 details 提取（整页乐观锁）。 */
  static conflictOf(err: unknown): ConflictPayload | null {
    const e = err as { details?: { blockDiff?: ConflictPayload['blockDiff']; serverBaseVersion?: number } };
    return e?.details?.blockDiff ? { serverBaseVersion: e.details.serverBaseVersion ?? 0, blockDiff: e.details.blockDiff } : null;
  }
}

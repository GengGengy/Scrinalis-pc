/* =============================================================================
 * AppStore —— 全局响应式数据层（页面唯一数据源）。
 *
 * 双模式：
 *  - mock（environment.useMock=true）：内存态真实增删改，数据从 demo-data 种子来，
 *    所有动作都有真实副作用（列表变化、状态翻转、计数更新），刷新重置。
 *  - live（useMock=false）：同一批方法内部改调 ApiClient（02 v2.3 §3.8 契约），
 *    成功后把响应写回同一批 signal —— 页面代码两种模式完全一致。
 *
 * 每个 slice 自带 loading/error，页面用 sliceState()/sliceError() 读三态。
 *
 * ========================= TODO(api) 联调必改点总览 =========================
 * 1. environments/environment.ts        useMock=false + apiBaseUrl（唯一开关）
 * 2. api.interceptor.ts                 登录成功后 setAccessToken(token)
 * 3. 本文件各 signal 的种子（this.demo.xxx）：live 模式下改由 load() 拉取，
 *    联调稳定后删除 core/demo-data.ts 与这些种子行（已逐一标注 TODO(api-seed)）
 * 4. auth.ts                            AuthState.signedIn / HomeRedirect 落点
 * 5. space.pages.ts                     编辑器 TipTap 接入（TODO(api/editor)）
 * 详见 FRONTEND-README.md「联调 / 测试 / 上线」章节。
 * ========================================================================== */
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiClient } from '../api/api-client.service';
import { normalizeHttpError } from '../api/api.interceptor';
import { ApiError } from '../api/api-types';
import {
  AttachmentRow, AuditRow, CommentRow, DemoData, DraftRow, GroupRow, InvitationRow,
  LabelRow, MemberRow, NotificationRow, OrgInfo, PageRow, RecentRow, SearchRow,
  SpaceRow, SysAdminRow, SysAuditRow, SysOrg, SysUserRow, TemplateRow, TrashRow, TreeNode,
  VersionRow,
} from '../demo-data';
import { UiState } from '../ui-state.service';

export type SliceState = 'idle' | 'loading' | 'ready' | 'error';
export type Err = ApiError | null;

/** UUID v4 演示生成（真实实现用 crypto.randomUUID / v7）。 */
export function uuid(): string {
  const h = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-';
    else out += h[Math.floor(Math.random() * 16)];
  }
  return out;
}

function nowLabel(): string { return '刚刚'; }
function today(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

@Injectable({ providedIn: 'root' })
export class AppStore {
  private readonly api = inject(ApiClient);
  readonly demo = inject(DemoData);
  readonly ui = inject(UiState);

  readonly isMock = environment.useMock;
  private readonly latency = environment.mockLatency;

  /* ------------------------------------------------------------ 会话 */
  readonly me = signal({ ...this.demo.me });
  readonly sessionError = signal<Err>(null);
  readonly sessionLoading = signal(false);

  /* ------------------------------------------------------- 组织与空间 */
  readonly orgs = signal<OrgInfo[]>(this.demo.orgs.map((o) => ({ ...o }))); // TODO(api-seed)：live 改由 store.load('orgs', () => api.myOrgs()) 填充
  readonly invitations = signal<InvitationRow[]>(this.demo.invitations.map((i) => ({ ...i })));
  readonly spaces = signal<SpaceRow[]>(this.demo.spaces.map((s) => ({ ...s }))); // TODO(api-seed)：live 改由 api.listSpaces(orgKey) 填充
  readonly defaultHome = signal({ ...this.demo.defaultHome });

  /* ------------------------------------------------------- 页面与内容 */
  readonly tree = signal<TreeNode[]>(cloneTree(this.demo.tree)); // TODO(api-seed)：live 改由 api.spaceTree(orgKey, spaceKey) 填充
  readonly everyoneTree = signal<TreeNode[]>(cloneTree(this.demo.everyoneTree));
  readonly page = signal<PageRow>({ ...this.demo.page }); // TODO(api-seed)：live 改由 api.pageDetail(pageId) 填充
  readonly versions = signal<VersionRow[]>(this.demo.versions.map((v) => ({ ...v })));
  readonly comments = signal<CommentRow[]>(this.demo.comments.map((c) => ({ ...c }))); // TODO(api-seed)：live 改由 api.listComments(pageId) 填充
  readonly attachments = signal<AttachmentRow[]>(this.demo.attachments.map((a) => ({ ...a }))); // TODO(api-seed)：live 改由 api.listAttachments(pageId) 填充

  /* ------------------------------------------------------- 工作台集合 */
  readonly recents = signal<RecentRow[]>(this.demo.recents.map((r) => ({ ...r })));
  readonly drafts = signal<DraftRow[]>(this.demo.drafts.map((d) => ({ ...d })));
  readonly notifications = signal<NotificationRow[]>(this.demo.notifications.map((n) => ({ ...n }))); // TODO(api-seed)：live 改由 api.notifications() 填充
  readonly searchResults = signal<SearchRow[]>(this.demo.searchResults.map((r) => ({ ...r })));
  readonly suggestions = signal<string[]>([...this.demo.suggestions]);
  readonly templates = signal<TemplateRow[]>(this.demo.templates.map((t) => ({ ...t }))); // TODO(api-seed)：live 改由 api.listTemplates(orgKey) 填充
  readonly labels = signal<LabelRow[]>(this.demo.labels.map((l) => ({ ...l }))); // TODO(api-seed)：live 改由 api.listLabels(orgKey) 填充
  readonly trash = signal<TrashRow[]>(this.demo.trash.map((t) => ({ ...t }))); // TODO(api-seed)：live 改由 api.orgTrash(orgKey) 填充
  readonly audit = signal<AuditRow[]>(this.demo.audit.map((a) => ({ ...a })));
  readonly members = signal<MemberRow[]>(this.demo.members.map((m) => ({ ...m }))); // TODO(api-seed)：live 改由 api.listMembers(orgKey) 填充
  readonly groups = signal<GroupRow[]>(this.demo.groups.map((g) => ({ ...g })));

  /* ------------------------------------------------------- 平台控制台 */
  readonly sysOrgs = signal<SysOrg[]>(this.demo.sysOrgs.map((o) => ({ ...o }))); // TODO(api-seed)：live 改由 api.sysOrgs() 填充
  readonly sysUsers = signal<SysUserRow[]>(this.demo.sysUsers.map((u) => ({ ...u }))); // TODO(api-seed)：live 改由 api.sysUsers() 填充
  readonly sysAudit = signal<SysAuditRow[]>(this.demo.sysAudit.map((a) => ({ ...a })));
  readonly sysAdmins = signal<SysAdminRow[]>(this.demo.sysAdmins.map((a) => ({ ...a })));
  readonly sysOverview = signal({ ...this.demo.sysOverview });
  readonly platformDefaultOrgKey = signal(this.demo.platformDefaultOrgKey);

  /* ------------------------------------------------------- slice 三态 */
  private readonly sliceStates = signal<Record<string, SliceState>>({});
  private readonly sliceErrors = signal<Record<string, Err>>({});

  sliceState(name: string): SliceState { return this.sliceStates()[name] ?? 'idle'; }
  sliceError(name: string): Err { return this.sliceErrors()[name] ?? null; }

  private setSlice(name: string, state: SliceState, err: Err = null): void {
    this.sliceStates.update((m) => ({ ...m, [name]: state }));
    this.sliceErrors.update((m) => ({ ...m, [name]: err }));
  }

  /** 当前空间的页面树（壳层侧栏用；树可被 createPage / rename / delete 修改）。 */
  treeData(): TreeNode[] {
    return this.ui.spaceKey() === 'everyone' ? this.everyoneTree() : this.tree();
  }

  /**
   * 通用 slice 加载器：mock 模式下视为已就绪（种子数据已在 signal 里）；
   * live 模式下执行 fn()（走 ApiClient）并写回 signal。
   */
  async load<T>(slice: string, fn: () => Promise<T>, apply?: (data: T) => void): Promise<void> {
    if (this.isMock) {
      if (this.sliceState(slice) === 'idle') this.setSlice(slice, 'ready');
      return;
    }
    this.setSlice(slice, 'loading');
    try {
      const data = await fn();
      apply?.(data);
      this.setSlice(slice, 'ready');
    } catch (e) {
      this.setSlice(slice, 'error', normalizeHttpError(e));
    }
  }

  /** mock 延迟包装：让骨架屏可见、交互有真实感。 */
  private async mockDelay(): Promise<void> {
    if (this.latency > 0) await new Promise((r) => setTimeout(r, this.latency));
  }

  /** 统一动作执行：始终调用 fn（fn 内部按 isMock 分支：live 走 API / mock 改本地状态）；mock 模式先加模拟延迟。 */
  private async act(slice: string, fn: () => Promise<void>): Promise<boolean> {
    this.setSlice(slice, 'loading');
    try {
      if (this.isMock) await this.mockDelay();
      await fn();
      this.setSlice(slice, 'ready');
      return true;
    } catch (e) {
      const err = normalizeHttpError(e);
      this.setSlice(slice, 'ready', err);
      this.ui.toast(err.message, 'error');
      return false;
    }
  }

  /* ============================================================ 会话动作 */
  async login(email: string, password: string, rememberMe: boolean): Promise<boolean> {
    this.sessionLoading.set(true);
    this.sessionError.set(null);
    try {
      if (!this.isMock) {
        await firstValueFrom(this.api.login({ email, password, rememberMe }));
        const info = await firstValueFrom(this.api.me());
        this.me.set({
          userId: info.userId, name: info.name, initial: info.name.slice(0, 1),
          email: info.email, role: 'Member', defaultOrgKey: info.defaultOrgKey,
          isSystemAdmin: info.isSystemAdmin,
        });
      } else {
        await this.mockDelay();
        if (password !== 'demo1234') {
          this.sessionError.set({ status: 401, code: 'AUTH_INVALID_CREDENTIALS', message: '邮箱或密码错误（演示口令：demo1234）' });
          return false;
        }
      }
      this.ui.toast('登录成功，正在进入默认组织', 'success');
      return true;
    } catch (e) {
      this.sessionError.set(normalizeHttpError(e));
      return false;
    } finally {
      this.sessionLoading.set(false);
    }
  }

  logout(): void {
    if (!this.isMock) { this.api.logout().subscribe({ error: () => undefined }); }
    this.ui.toast('已退出登录', 'success');
  }

  /* ============================================================ 组织动作 */
  async setDefaultOrg(orgKey: string): Promise<boolean> {
    const org = this.orgs().find((o) => o.orgKey === orgKey);
    if (!org) return false;
    return this.act('orgs', async () => {
      if (!this.isMock) await firstValueFrom(this.api.updateMe({ defaultOrgKey: orgKey }));
      this.me.update((m) => ({ ...m, defaultOrgKey: orgKey }));
      this.orgs.update((list) => list.map((o) => ({ ...o, isDefault: o.orgKey === orgKey })));
      this.defaultHome.set({ orgKey, spaceKey: org.defaultSpaceKey ?? 'everyone' });
    }).then((ok) => {
      if (ok) this.ui.toast(`已将「${org.name}」设为默认组织，下次登录进入它的默认空间`, 'success');
      return ok;
    });
  }

  async createOrg(name: string, orgKey: string): Promise<boolean> {
    const key = orgKey.trim().toLowerCase();
    if (!/^[a-z][a-z0-9_-]{1,31}$/.test(key)) {
      this.ui.toast('组织 Key 需以字母开头，2–32 位小写字母/数字/连字符', 'error');
      return false;
    }
    if (this.orgs().some((o) => o.orgKey === key) || this.sysOrgs().some((o) => o.orgKey === key)) {
      this.ui.toast('该组织 Key 已被占用（ORG_KEY_TAKEN）', 'error');
      return false;
    }
    return this.act('orgs', async () => {
      if (!this.isMock) await firstValueFrom(this.api.createOrg({ name, orgKey: key }, uuid()));
      this.orgs.update((list) => [...list, {
        name, orgKey: key, isDefault: false,
        defaultSpaceKey: 'general', defaultSpaceName: '通用',
      }]);
      this.sysOrgs.update((list) => [...list, {
        name, orgKey: key, status: 'Provisioning', members: 1, spaces: 1,
        pages: 0, created: today().slice(0, 10), owner: this.me().name,
      }]);
    }).then((ok) => {
      if (ok) this.ui.toast(`组织「${name}」已创建，正在初始化默认空间`, 'success');
      return ok;
    });
  }

  async switchOrg(orgKey: string): Promise<void> {
    const org = this.orgs().find((o) => o.orgKey === orgKey);
    if (!org) { this.ui.toast('你不在该组织中，或组织不存在', 'error'); return; }
    if (!this.isMock) {
      try { await firstValueFrom(this.api.switchOrgContext(orgKey)); } catch { /* 上下文重建失败仍可浏览 */ }
    }
    this.ui.toast(`已切换到「${org.name}」`, 'success');
  }

  async inviteMember(orgKey: string, email: string, role: 'Admin' | 'Member'): Promise<boolean> {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.ui.toast('请输入有效邮箱地址', 'error');
      return false;
    }
    return this.act('members', async () => {
      if (!this.isMock) await firstValueFrom(this.api.inviteMember(orgKey, { email, role }, uuid()));
      this.members.update((list) => [...list, {
        userId: uuid(), name: email.split('@')[0], email, role,
        status: '待接受邀请', initial: email.slice(0, 1).toUpperCase(),
      }]);
    }).then((ok) => {
      if (ok) this.ui.toast(`邀请已发送至 ${email}（${role === 'Admin' ? '管理员' : '成员'}）`, 'success');
      return ok;
    });
  }

  async changeMemberRole(orgKey: string, userId: string, role: 'Admin' | 'Member'): Promise<boolean> {
    return this.act('members', async () => {
      if (!this.isMock) await firstValueFrom(this.api.changeMemberRole(orgKey, userId, role));
      this.members.update((list) => list.map((m) => (m.userId === userId ? { ...m, role } : m)));
    }).then((ok) => {
      if (ok) this.ui.toast(`角色已更新为 ${role === 'Admin' ? '管理员' : '成员'}`, 'success');
      return ok;
    });
  }

  async removeMember(orgKey: string, userId: string): Promise<boolean> {
    const target = this.members().find((m) => m.userId === userId);
    const admins = this.members().filter((m) => m.role === 'Admin' && m.status === '正常');
    if (target?.role === 'Admin' && admins.length <= 1) {
      this.ui.toast('无法移除最后一名管理员', 'error');
      return false;
    }
    return this.act('members', async () => {
      if (!this.isMock) await firstValueFrom(this.api.removeMember(orgKey, userId));
      this.members.update((list) => list.filter((m) => m.userId !== userId));
    }).then((ok) => {
      if (ok) this.ui.toast(`已移除 ${target?.name ?? '成员'}`, 'success');
      return ok;
    });
  }

  async acceptInvitation(invitationId: string): Promise<void> {
    const inv = this.invitations().find((i) => i.id === invitationId) ?? this.invitations()[0];
    if (!inv) { this.ui.toast('没有待处理的邀请', 'error'); return; }
    await this.act('orgs', async () => {
      if (!this.isMock) await firstValueFrom(this.api.acceptInvitation(invitationId));
      this.orgs.update((list) => [...list, { name: inv.org, orgKey: inv.orgKey, isDefault: false }]);
      this.invitations.update((list) => list.filter((i) => i.id !== inv.id));
    }).then((ok) => {
      if (ok) this.ui.toast(`已加入「${inv.org}」；默认组织未改变，可在组织列表中设为默认`, 'success');
    });
  }

  async leaveOrg(orgKey: string): Promise<boolean> {
    if (this.orgs().length <= 1) {
      this.ui.toast('至少保留一个组织成员关系（LAST_ORG_MEMBERSHIP）', 'error');
      return false;
    }
    return this.act('orgs', async () => {
      if (!this.isMock) await firstValueFrom(this.api.leaveOrg(orgKey));
      this.orgs.update((list) => list.filter((o) => o.orgKey !== orgKey));
    }).then((ok) => {
      if (ok) this.ui.toast('已退出该组织', 'success');
      return ok;
    });
  }

  /* ============================================================ 空间动作 */
  async toggleStar(spaceKey: string): Promise<void> {
    const sp = this.spaces().find((s) => s.spaceKey === spaceKey);
    if (!sp) return;
    if (!this.isMock) this.api.toggleStar(this.ui.orgKey(), spaceKey).subscribe({ error: () => undefined });
    this.spaces.update((list) => list.map((s) => (s.spaceKey === spaceKey ? { ...s, starred: !s.starred } : s)));
    this.ui.toast(sp.starred ? '已取消收藏' : '已收藏该空间', 'success');
  }

  async createSpace(name: string, spaceKey: string, type: 'personal' | 'team' | 'shared', description: string): Promise<boolean> {
    const key = spaceKey.trim().toLowerCase();
    if (!/^[a-z][a-z0-9_-]{1,31}$/.test(key)) {
      this.ui.toast('空间 Key 需以字母开头，2–32 位小写字母/数字/连字符', 'error');
      return false;
    }
    if (this.spaces().some((s) => s.spaceKey === key)) {
      this.ui.toast('该空间 Key 已被占用（SPACE_KEY_TAKEN）', 'error');
      return false;
    }
    return this.act('spaces', async () => {
      if (!this.isMock) await firstValueFrom(this.api.createSpace(this.ui.orgKey(), { name, spaceKey: key, type, description }, uuid()));
      this.spaces.update((list) => [...list, {
        name, spaceKey: key, type: type === 'personal' ? '个人空间' : type === 'shared' ? '共享空间' : '团队空间',
        pages: 0, updated: nowLabel(), starred: false, desc: description,
      }]);
    }).then((ok) => {
      if (ok) this.ui.toast(`空间「${name}」已创建`, 'success');
      return ok;
    });
  }

  async setDefaultSpace(spaceKey: string): Promise<boolean> {
    const org = this.orgs().find((o) => o.orgKey === this.ui.orgKey());
    if (!org) return false;
    return this.act('spaces', async () => {
      if (!this.isMock) await firstValueFrom(this.api.setDefaultSpace(this.ui.orgKey(), spaceKey));
      this.orgs.update((list) => list.map((o) =>
        o.orgKey === org.orgKey
          ? { ...o, defaultSpaceKey: spaceKey, defaultSpaceName: this.spaces().find((s) => s.spaceKey === spaceKey)?.name ?? '' }
          : o));
    }).then((ok) => {
      if (ok) this.ui.toast('已设为默认空间；原默认空间现在可以删除', 'success');
      return ok;
    });
  }

  async deleteSpace(spaceKey: string): Promise<boolean> {
    const org = this.orgs().find((o) => o.orgKey === this.ui.orgKey());
    if (org?.defaultSpaceKey === spaceKey) {
      this.ui.toast('默认空间不可删除，请先把默认标记转移到其他空间（DEFAULT_SPACE_PROTECTED）', 'error');
      return false;
    }
    const sp = this.spaces().find((s) => s.spaceKey === spaceKey);
    return this.act('spaces', async () => {
      if (!this.isMock) await firstValueFrom(this.api.deleteSpace(this.ui.orgKey(), spaceKey));
      this.spaces.update((list) => list.filter((s) => s.spaceKey !== spaceKey));
      this.trash.update((list) => [{
        id: uuid(), type: '页面', title: `${sp?.name ?? spaceKey}（空间）`,
        by: this.me().name, time: today().slice(0, 10), days: 30, path: sp?.name ?? spaceKey,
      }, ...list]);
    }).then((ok) => {
      if (ok) this.ui.toast(`空间「${sp?.name ?? spaceKey}」已进入组织回收站（30 天后自动清除）`, 'success');
      return ok;
    });
  }

  /* ============================================================ 页面动作 */
  async renamePage(pageId: string, title: string): Promise<boolean> {
    if (!title.trim()) { this.ui.toast('标题不能为空', 'error'); return false; }
    if (title.length > 255) { this.ui.toast('标题过长（TITLE_TOO_LONG）', 'error'); return false; }
    return this.act('page', async () => {
      if (!this.isMock) await firstValueFrom(this.api.renamePage(pageId, title));
      this.page.update((p) => ({ ...p, title }));
      this.renameInTree(pageId, title);
    }).then((ok) => {
      if (ok) this.ui.toast('页面已重命名', 'success');
      return ok;
    });
  }

  async createPage(spaceId: string, title: string, permissionMode: 'inherit' | 'custom'): Promise<string | null> {
    if (!title.trim()) { this.ui.toast('请填写页面标题', 'error'); return null; }
    if (this.isMock) await this.mockDelay();
    if (!this.isMock) {
      try {
        const created = await firstValueFrom(this.api.createPage(spaceId, { title, permissionMode }, uuid()));
        return created.id;
      } catch (e) {
        this.ui.toast(normalizeHttpError(e).message, 'error');
        return null;
      }
    }
    const id = uuid();
    this.tree.update((root) => [...root, { id, title, icon: 'doc', children: [] }]);
    this.ui.toast(permissionMode === 'custom' ? '页面已创建，自定义权限已应用' : '页面已创建（继承空间默认权限）', 'success');
    return id;
  }

  async deletePage(pageId: string): Promise<boolean> {
    const page = this.page();
    return this.act('page', async () => {
      if (!this.isMock) await firstValueFrom(this.api.deletePage(pageId));
      this.removeFromTree(pageId);
      this.trash.update((list) => [{
        id: uuid(), type: '页面', title: page.title, by: this.me().name,
        time: today().slice(0, 10), days: 30, path: page.breadcrumb.join(' / '),
      }, ...list]);
    }).then((ok) => {
      if (ok) this.ui.toast('页面已进入回收站（30 天内可恢复）', 'success');
      return ok;
    });
  }

  async publishPage(pageId: string): Promise<boolean> {
    return this.act('page', async () => {
      if (!this.isMock) await firstValueFrom(this.api.publish(pageId));
      this.page.update((p) => ({ ...p, status: 'published', version: p.version + 1 }));
    }).then((ok) => {
      if (ok) this.ui.toast('页面已发布', 'success');
      return ok;
    });
  }

  async saveDraft(pageId: string, baseVersion: number, blocks: unknown[]): Promise<'saved' | 'conflict' | 'failed'> {
    if (!this.isMock) {
      try {
        await firstValueFrom(this.api.putDraft(pageId, { baseVersion, blocks }));
        return 'saved';
      } catch (e) {
        const err = normalizeHttpError(e);
        if (err.code === 'PAGE_VERSION_CONFLICT') return 'conflict';
        this.ui.toast(err.message, 'error');
        return 'failed';
      }
    }
    await this.mockDelay();
    if (baseVersion < this.page().version) return 'conflict';
    return 'saved';
  }

  /* ------------------------------------------------------------- 评论 */
  async addComment(pageId: string, body: string, anchorText: string): Promise<boolean> {
    if (!body.trim()) { this.ui.toast('评论内容不能为空', 'error'); return false; }
    return this.act('comments', async () => {
      if (!this.isMock) await firstValueFrom(this.api.addComment(pageId, { body, anchorText }, uuid()));
      this.comments.update((list) => [...list, {
        id: uuid(), author: this.me().name, initial: this.me().initial,
        time: nowLabel(), body, state: 'open', anchor: anchorText,
      }]);
    }).then((ok) => {
      if (ok) this.ui.toast('评论已添加', 'success');
      return ok;
    });
  }

  async toggleCommentResolved(pageId: string, commentId: string): Promise<void> {
    const c = this.comments().find((x) => x.id === commentId);
    if (!c) return;
    const next = c.state === 'open';
    if (!this.isMock) this.api.resolveComment(pageId, commentId, next).subscribe({ error: () => undefined });
    this.comments.update((list) => list.map((x) => (x.id === commentId ? { ...x, state: next ? 'resolved' : 'open' } : x)));
    this.ui.toast(next ? '评论已解决' : '评论已重新打开', 'success');
  }

  /* ------------------------------------------------------------- 附件 */
  async uploadAttachment(pageId: string, file: { name: string; sizeLabel: string; type: string }): Promise<boolean> {
    const mb = parseFloat(file.sizeLabel);
    if (file.sizeLabel.endsWith('GB') || mb > 100) {
      this.ui.toast('单文件上限 100MB（UPLOAD_TOO_LARGE）', 'error');
      return false;
    }
    return this.act('attachments', async () => {
      if (!this.isMock) {
        const init = await firstValueFrom(this.api.attachmentInit(pageId, { fileName: file.name, sizeBytes: 0, contentType: file.type }));
        await firstValueFrom(this.api.attachmentComplete(pageId, { uploadId: init.uploadId }));
      }
      this.attachments.update((list) => [...list, {
        id: uuid(), name: file.name, type: file.type, size: file.sizeLabel,
        by: this.me().name, time: nowLabel(), version: 'v1', refs: 0,
      }]);
    }).then((ok) => {
      if (ok) this.ui.toast(`「${file.name}」上传成功`, 'success');
      return ok;
    });
  }

  async deleteAttachment(pageId: string, attachmentId: string): Promise<boolean> {
    const a = this.attachments().find((x) => x.id === attachmentId);
    return this.act('attachments', async () => {
      if (!this.isMock) await firstValueFrom(this.api.deleteAttachment(pageId, attachmentId));
      this.attachments.update((list) => list.filter((x) => x.id !== attachmentId));
    }).then((ok) => {
      if (ok) this.ui.toast(`已删除「${a?.name ?? '附件'}」`, 'success');
      return ok;
    });
  }

  /* ------------------------------------------------------------- 收藏 / 最近 */
  async clearRecents(): Promise<void> {
    if (!this.isMock) this.api.clearRecents().subscribe({ error: () => undefined });
    this.recents.set([]);
    this.ui.toast('最近访问已清空', 'success');
  }

  /* ------------------------------------------------------------- 通知 */
  async markNotificationRead(id: string): Promise<void> {
    if (!this.isMock) this.api.markNotificationRead(id).subscribe({ error: () => undefined });
    this.notifications.update((list) => list.map((n) => (n.id === id ? { ...n, unread: false } : n)));
    this.ui.toast('已标为已读', 'success');
  }

  async markAllNotificationsRead(): Promise<void> {
    if (!this.isMock) this.api.markAllNotificationsRead().subscribe({ error: () => undefined });
    this.notifications.update((list) => list.map((n) => ({ ...n, unread: false })));
    this.ui.toast('已全部标为已读', 'success');
  }

  /* ------------------------------------------------------------- 搜索 */
  async runSearch(q: string, opts: { spaceKey?: string; includeArchived?: boolean } = {}): Promise<void> {
    await this.act('search', async () => {
      if (!this.isMock) {
        const res = await firstValueFrom(this.api.search(this.ui.orgKey(), { q, ...opts, withTotal: true }));
        this.searchResults.set(res.items.map((h) => ({
          title: h.title, snippet: h.snippetHtml,
          meta: `${h.spaceName} · 更新于 ${h.updatedAt.slice(0, 10)}`,
          archived: h.archived,
        })));
      } else {
        const needle = q.trim().toLowerCase();
        if (needle) {
          const hits = this.demo.searchResults.filter((r) =>
            r.title.toLowerCase().includes(needle) || r.snippet.toLowerCase().includes(needle));
          this.searchResults.set(hits);
        } else {
          this.searchResults.set([]);
        }
      }
    });
  }

  /* ------------------------------------------------------------- 回收站 */
  async restoreTrashItem(itemId: string): Promise<boolean> {
    const item = this.trash().find((t) => t.id === itemId);
    return this.act('trash', async () => {
      if (!this.isMock) await firstValueFrom(this.api.restoreTrashItem(this.ui.orgKey(), itemId));
      this.trash.update((list) => list.filter((t) => t.id !== itemId));
    }).then((ok) => {
      if (ok) this.ui.toast(`「${item?.title ?? '条目'}」已恢复`, 'success');
      return ok;
    });
  }

  async purgeTrashItem(itemId: string): Promise<boolean> {
    const item = this.trash().find((t) => t.id === itemId);
    return this.act('trash', async () => {
      if (!this.isMock) await firstValueFrom(this.api.purgeTrashItem(this.ui.orgKey(), itemId, item?.title ?? ''));
      this.trash.update((list) => list.filter((t) => t.id !== itemId));
    }).then((ok) => {
      if (ok) this.ui.toast('已永久删除，不可恢复', 'success');
      return ok;
    });
  }

  /* ------------------------------------------------------------- 模板 / 标签 */
  /* ------------------------------------------------------------- 资料与账号 */
  async updateProfile(name: string): Promise<boolean> {
    const trimmed = name.trim();
    if (!trimmed) { this.ui.toast('显示名不能为空', 'error'); return false; }
    if (trimmed.length > 64) { this.ui.toast('显示名过长（最多 64 字）', 'error'); return false; }
    return this.act('me', async () => {
      if (!this.isMock) await firstValueFrom(this.api.updateMe({ displayName: trimmed }));
      this.me.update((m) => ({ ...m, name: trimmed, initial: trimmed.slice(0, 1) }));
    }).then((ok) => {
      if (ok) this.ui.toast('资料已保存', 'success');
      return ok;
    });
  }

  async updateEmail(email: string, password: string): Promise<boolean> {
    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      this.ui.toast('请输入有效邮箱地址', 'error'); return false;
    }
    if (!password) { this.ui.toast('请输入当前密码以确认身份', 'error'); return false; }
    return this.act('me', async () => {
      if (!this.isMock) await firstValueFrom(this.api.updateMe({ email: trimmed }));
      this.me.update((m) => ({ ...m, email: trimmed }));
    }).then((ok) => {
      if (ok) this.ui.toast('邮箱已更新；验证邮件已发送至新地址', 'success');
      return ok;
    });
  }

  async changePassword(oldPassword: string, newPassword: string, confirm: string): Promise<boolean> {
    if (!oldPassword) { this.ui.toast('请输入当前密码', 'error'); return false; }
    if (newPassword.length < 8) { this.ui.toast('新密码至少 8 位（PASSWORD_WEAK）', 'error'); return false; }
    if (newPassword !== confirm) { this.ui.toast('两次输入的新密码不一致', 'error'); return false; }
    if (newPassword === oldPassword) { this.ui.toast('新密码不能与当前密码相同', 'error'); return false; }
    return this.act('me', async () => {
      if (!this.isMock) await firstValueFrom(this.api.changePassword({ oldPassword, newPassword }));
    }).then((ok) => {
      if (ok) this.ui.toast('密码已修改；其他设备将要求重新登录', 'success');
      return ok;
    });
  }

  async updateAvatar(dataUrl: string, fileName: string): Promise<boolean> {
    if (dataUrl.length > 2 * 1024 * 1024) {
      this.ui.toast('头像文件过大（上限 2MB）', 'error'); return false;
    }
    return this.act('me', async () => {
      if (!this.isMock) await firstValueFrom(this.api.updateMe({ avatarFileId: fileName }));
      this.me.update((m) => ({ ...m, avatarDataUrl: dataUrl }));
    }).then((ok) => {
      if (ok) this.ui.toast('头像已更新', 'success');
      return ok;
    });
  }

  async acceptTerms(version: string): Promise<boolean> {
    return this.act('me', async () => {
      if (!this.isMock) await firstValueFrom(this.api.acceptTerms({ version }));
      this.me.update((m) => ({ ...m, termsVersion: version }));
    }).then((ok) => {
      if (ok) this.ui.toast(`已确认服务条款 v${version}`, 'success');
      return ok;
    });
  }

  async closeAccount(): Promise<boolean> {
    return this.act('me', async () => {
      if (!this.isMock) await firstValueFrom(this.api.deactivateMe({ confirmText: '注销' }));
    }).then((ok) => {
      if (ok) this.ui.toast('注销申请已提交；7 天冷静期内重新登录即可撤销', 'success');
      return ok;
    });
  }

  async updateTemplate(templateId: string, name: string, description: string): Promise<boolean> {
    if (!name.trim()) { this.ui.toast('模板名称不能为空', 'error'); return false; }
    return this.act('templates', async () => {
      if (!this.isMock) await firstValueFrom(this.api.updateTemplate(this.ui.orgKey(), templateId, { name: name.trim(), description }));
      this.templates.update((list) => list.map((t) => (t.id === templateId ? { ...t, name: name.trim(), desc: description } : t)));
    }).then((ok) => {
      if (ok) this.ui.toast(`模板「${name.trim()}」已更新`, 'success');
      return ok;
    });
  }

  async createTemplate(name: string, description: string): Promise<boolean> {
    return this.act('templates', async () => {
      if (!this.isMock) await firstValueFrom(this.api.createTemplate(this.ui.orgKey(), { name, description }, uuid()));
      this.templates.update((list) => [...list, { id: uuid(), name, group: '组织模板', desc: description, pages: '0' }]);
    }).then((ok) => {
      if (ok) this.ui.toast(`模板「${name}」已创建`, 'success');
      return ok;
    });
  }

  async createLabel(name: string): Promise<boolean> {
    const key = name.trim().toLowerCase().replace(/\s+/g, '-');
    if (this.labels().some((l) => l.key === key)) {
      this.ui.toast('同名标签已存在', 'error');
      return false;
    }
    return this.act('labels', async () => {
      if (!this.isMock) await firstValueFrom(this.api.createLabel(this.ui.orgKey(), { name }, uuid()));
      this.labels.update((list) => [...list, { name, key, refs: 0 }]);
    }).then((ok) => {
      if (ok) this.ui.toast(`标签「${name}」已创建`, 'success');
      return ok;
    });
  }

  async deleteLabel(labelId: string): Promise<boolean> {
    const l = this.labels().find((x) => x.key === labelId);
    return this.act('labels', async () => {
      if (!this.isMock) await firstValueFrom(this.api.deleteLabel(this.ui.orgKey(), labelId));
      this.labels.update((list) => list.filter((x) => x.key !== labelId));
    }).then((ok) => {
      if (ok) this.ui.toast(`已删除标签「${l?.name ?? ''}」`, 'success');
      return ok;
    });
  }

  /* ============================================================ 平台控制台 */
  async sysSuspendOrg(orgKey: string, reason: string): Promise<boolean> {
    if (!reason.trim()) { this.ui.toast('必须填写原因并写入平台审计', 'error'); return false; }
    return this.act('sysOrgs', async () => {
      if (!this.isMock) await firstValueFrom(this.api.sysSuspendOrg(orgKey, reason));
      this.sysOrgs.update((list) => list.map((o) => (o.orgKey === orgKey ? { ...o, status: 'Suspended' } : o)));
      this.pushSysAudit('org.suspend', orgKey, '状态 Active → Suspended');
    }).then((ok) => {
      if (ok) this.ui.toast(`已暂停 ${orgKey}，写操作返回 ORG_UNAVAILABLE，已写入平台审计`, 'success');
      return ok;
    });
  }

  async sysRestoreOrg(orgKey: string): Promise<boolean> {
    return this.act('sysOrgs', async () => {
      if (!this.isMock) await firstValueFrom(this.api.sysRestoreOrg(orgKey, '恢复'));
      this.sysOrgs.update((list) => list.map((o) => (o.orgKey === orgKey ? { ...o, status: 'Active' } : o)));
      this.pushSysAudit('org.restore', orgKey, '状态 → Active');
    }).then((ok) => {
      if (ok) this.ui.toast('组织已恢复为正常状态，成员写权限已恢复', 'success');
      return ok;
    });
  }

  async sysSetDefaultOrg(orgKey: string, reason: string): Promise<boolean> {
    if (!reason.trim()) { this.ui.toast('必须填写原因并写入平台审计', 'error'); return false; }
    const target = this.sysOrgs().find((o) => o.orgKey === orgKey);
    if (target?.status === 'Provisioning' || target?.status === 'Suspended') {
      this.ui.toast('初始化中/已暂停的组织不能设为平台默认组织', 'error');
      return false;
    }
    return this.act('sysOrgs', async () => {
      if (!this.isMock) await firstValueFrom(this.api.sysSetDefaultOrg(orgKey, reason));
      this.platformDefaultOrgKey.set(orgKey);
      this.pushSysAudit('org.setDefault', orgKey, `平台默认组织 → ${orgKey}`);
    }).then((ok) => {
      if (ok) this.ui.toast('平台默认组织已切换；仅影响此后注册的新用户', 'success');
      return ok;
    });
  }

  async sysDisableUser(userId: string, reason: string): Promise<boolean> {
    const u = this.sysUsers().find((x) => x.userId === userId);
    return this.act('sysUsers', async () => {
      if (!this.isMock) await firstValueFrom(this.api.sysDisableUser(userId, reason));
      this.sysUsers.update((list) => list.map((x) => (x.userId === userId ? { ...x, status: 'Disabled' } : x)));
      this.pushSysAudit('user.disable', '—', u?.email ?? userId);
    }).then((ok) => {
      if (ok) this.ui.toast(`已停用 ${u?.email ?? ''}，会话已撤销`, 'success');
      return ok;
    });
  }

  async sysEnableUser(userId: string): Promise<boolean> {
    const u = this.sysUsers().find((x) => x.userId === userId);
    return this.act('sysUsers', async () => {
      if (!this.isMock) await firstValueFrom(this.api.sysEnableUser(userId, '启用'));
      this.sysUsers.update((list) => list.map((x) => (x.userId === userId ? { ...x, status: 'Active' } : x)));
      this.pushSysAudit('user.enable', '—', u?.email ?? userId);
    }).then((ok) => {
      if (ok) this.ui.toast(`已启用 ${u?.email ?? ''}，旧会话不会恢复`, 'success');
      return ok;
    });
  }

  async sysRevokeSessions(userId: string): Promise<boolean> {
    const u = this.sysUsers().find((x) => x.userId === userId);
    return this.act('sysUsers', async () => {
      if (!this.isMock) await firstValueFrom(this.api.sysRevokeSessions(userId));
      this.pushSysAudit('user.revokeSessions', '—', u?.email ?? userId);
    }).then((ok) => {
      if (ok) this.ui.toast(`已强制下线 ${u?.email ?? ''}`, 'success');
      return ok;
    });
  }

  async sysGrantAdmin(userId: string, reason: string): Promise<boolean> {
    const u = this.sysUsers().find((x) => x.userId === userId);
    if (!u) { this.ui.toast('请选择平台用户', 'error'); return false; }
    if (!reason.trim()) { this.ui.toast('必须填写原因并写入平台审计', 'error'); return false; }
    if (this.sysAdmins().some((a) => a.email === u.email && a.status === 'Active')) {
      this.ui.toast('该账号已是系统管理员', 'error');
      return false;
    }
    return this.act('sysAdmins', async () => {
      if (!this.isMock) await firstValueFrom(this.api.sysGrantAdmin({ userId, reason }));
      this.sysAdmins.update((list) => [...list, {
        userId, name: u.name, email: u.email, grantedBy: this.me().name,
        grantedAt: today(), status: 'Active',
      }]);
      this.sysUsers.update((list) => list.map((x) => (x.userId === userId ? { ...x, sysadmin: true } : x)));
      this.pushSysAudit('sysadmin.grant', '—', u.email);
    }).then((ok) => {
      if (ok) this.ui.toast('已授予系统管理员并写入平台审计', 'success');
      return ok;
    });
  }

  async sysRevokeAdmin(userId: string): Promise<boolean> {
    const a = this.sysAdmins().find((x) => x.userId === userId);
    if (!a) return false;
    if (a.email === this.me().email) {
      this.ui.toast('不能撤销自己的系统管理员身份（409 SYSADMIN_SELF_REVOKE）', 'error');
      return false;
    }
    if (this.sysAdmins().filter((x) => x.status === 'Active').length <= 1) {
      this.ui.toast('平台至少保留一名系统管理员（409 LAST_SYSADMIN_REMOVAL）', 'error');
      return false;
    }
    return this.act('sysAdmins', async () => {
      if (!this.isMock) await firstValueFrom(this.api.sysRevokeAdmin(userId, '撤销'));
      this.sysAdmins.update((list) => list.map((x) => (x.userId === userId ? { ...x, status: 'Revoked' } : x)));
      this.sysUsers.update((list) => list.map((x) => (x.userId === userId ? { ...x, sysadmin: false } : x)));
      this.pushSysAudit('sysadmin.revoke', '—', a.email);
    }).then((ok) => {
      if (ok) this.ui.toast(`已撤销 ${a.name} 的系统管理员身份`, 'success');
      return ok;
    });
  }

  /* ------------------------------------------------------------- 内部工具 */
  private pushSysAudit(action: string, org: string, target: string): void {
    this.sysAudit.update((list) => [{
      time: today(), actor: this.me().name, action, org, target, ip: '127.0.0.1',
    }, ...list]);
    this.sysOverview.update((o) => ({ ...o, actions24h: o.actions24h + 1 }));
    this.audit.update((list) => [{
      time: today(), actor: this.me().name, action, target, ip: '127.0.0.1',
    }, ...list]);
  }

  private renameInTree(pageId: string, title: string): void {
    const walk = (nodes: TreeNode[]): TreeNode[] =>
      nodes.map((n) => (n.id === pageId ? { ...n, title } : { ...n, children: walk(n.children) }));
    this.tree.update((root) => walk(root));
    this.everyoneTree.update((root) => walk(root));
  }

  private removeFromTree(pageId: string): void {
    const walk = (nodes: TreeNode[]): TreeNode[] =>
      nodes.filter((n) => n.id !== pageId).map((n) => ({ ...n, children: walk(n.children) }));
    this.tree.update((root) => walk(root));
    this.everyoneTree.update((root) => walk(root));
  }
}

function cloneTree(nodes: TreeNode[]): TreeNode[] {
  return nodes.map((n) => ({ ...n, children: cloneTree(n.children) }));
}

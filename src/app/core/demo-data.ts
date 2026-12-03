/* =============================================================================
 * 种子数据（MOCK SEED）—— AppStore 的初始内存态。
 *
 * ⚠️ 仅在 environment.useMock = true 时作为 Store 种子；接入后端后由
 *    ApiClient 响应替代，字段与 02 v2.3 §3.8 DTO（api-types.ts）保持可映射。
 * ============================================================================= */
import { Injectable } from '@angular/core';

export interface TreeNode {
  id: string;
  title: string;
  icon: 'tree' | 'doc';
  badge?: string;
  children: TreeNode[];
}

export interface OrgInfo {
  name: string;
  orgKey: string;
  isDefault: boolean;
  defaultSpaceKey?: string;
  defaultSpaceName?: string;
}

export interface SysOrg extends Omit<OrgInfo, 'isDefault'> {
  status: 'Active' | 'Suspended' | 'ReadOnly' | 'Provisioning';
  members: number;
  spaces: number;
  pages: number;
  created: string;
  owner: string;
}

export const DEMO = {
  orgKey: 'scrinalis_everyone',
  orgName: 'Scrinalis_everyone',
  spaceKey: 'everyone',
  spaceName: '公共知识区',
  pageId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c5d',
  childPageId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c5e',
  groupId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c60',
  tag: '发布流程',
  templateId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c61',
  labelId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c62',
  id: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c63',
  userId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c64',
  taskId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c65',
} as const;

export interface MeInfo { userId: string; name: string; initial: string; email: string; role: string; defaultOrgKey: string; isSystemAdmin: boolean; avatarDataUrl?: string; termsVersion?: string; }
export interface InvitationRow { id: string; org: string; orgKey: string; from: string; expires: string; }
export interface SpaceRow { name: string; spaceKey: string; type: string; pages: number; updated: string; starred: boolean; desc: string; archived?: boolean; }
export interface PageRow { id: string; title: string; status: 'draft' | 'review' | 'published'; creator: string; updated: string; words: number; version: number; breadcrumb: string[]; }
export interface VersionRow { v: number; author: string; date: string; note: string; delta: string; current?: boolean; }
export interface CommentRow { id: string; author: string; initial: string; time: string; body: string; state: 'open' | 'resolved'; anchor: string; }
export interface AttachmentRow { id: string; name: string; type: string; size: string; by: string; time: string; version: string; refs: number; }
export interface MemberRow { userId: string; name: string; email: string; role: string; status: string; initial: string; }
export interface GroupRow { name: string; members: number; system: boolean; desc: string; }
export interface NotificationRow { id: string; type: string; actor: string; text: string; time: string; unread: boolean; }
export interface TemplateRow { id: string; name: string; group: string; desc: string; pages: string; }
export interface LabelRow { name: string; key: string; refs: number; }
export interface SearchRow { title: string; snippet: string; meta: string; archived: boolean; }
export interface DraftRow { title: string; space: string; time: string; conflict: boolean; }
export interface RecentRow { title: string; space: string; time: string; }
export interface TrashRow { id: string; type: string; title: string; by: string; time: string; days: number; path: string; }
export interface AuditRow { time: string; actor: string; action: string; target: string; ip: string; }
export interface SysUserRow { userId: string; name: string; email: string; status: string; orgs: number; lastLogin: string; sysadmin: boolean; }
export interface SysAuditRow extends AuditRow { org: string; }
export interface SysAdminRow { userId: string; name: string; email: string; grantedBy: string; grantedAt: string; status: 'Active' | 'Revoked'; }

@Injectable({ providedIn: 'root' })
// TODO(api)【联调收尾】：本文件整体删除 —— AppStore 种子行（TODO(api-seed) 标注）
// 全部改为 load() 拉 ApiClient 后，此处与 DEMO 常量一并移除。
export class DemoData {
  readonly __demo = true;

  readonly me: MeInfo = {
    userId: DEMO.userId,
    name: '林雨',
    initial: '林',
    email: 'linyu@acme.example',
    role: 'Admin',
    defaultOrgKey: 'scrinalis_everyone',
    isSystemAdmin: false,
  };

  readonly orgs: OrgInfo[] = [
    { name: 'Scrinalis_everyone', orgKey: 'scrinalis_everyone', isDefault: true, defaultSpaceKey: 'everyone', defaultSpaceName: '公共知识区' },
    { name: 'Acme 研发中心', orgKey: 'acme', isDefault: false, defaultSpaceKey: 'product', defaultSpaceName: '产品规范' },
    { name: '设计评审组', orgKey: 'design-review', isDefault: false, defaultSpaceKey: 'design', defaultSpaceName: '设计规范' },
  ];

  platformDefaultOrgKey = 'scrinalis_everyone';
  defaultHome = { orgKey: 'scrinalis_everyone', spaceKey: 'everyone' };

  readonly everyoneSpace = { name: '公共知识区', spaceKey: 'everyone', orgKey: 'scrinalis_everyone', pages: 3, desc: '产品帮助、版本公告与新人指南' };

  readonly everyoneTree: TreeNode[] = [
    { id: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4d01', title: '帮助中心', icon: 'tree', children: [
      { id: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4d02', title: '新手入门', icon: 'doc', children: [] },
    ] },
    { id: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4d03', title: '版本公告', icon: 'doc', badge: '新', children: [] },
    { id: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4d04', title: '新人指南', icon: 'doc', children: [] },
  ];

  readonly invitations: InvitationRow[] = [
    { id: 'inv-1', org: '设计评审组', orgKey: 'design-review', from: '王敏', expires: '2026-12-09' },
  ];

  readonly spaces: SpaceRow[] = [
    { name: '产品规范', spaceKey: 'product', type: '团队空间', pages: 128, updated: '3 分钟前', starred: true, desc: '产品需求、设计决策与发布规范' },
    { name: '工程手册', spaceKey: 'engineering', type: '团队空间', pages: 64, updated: '昨天 16:20', starred: false, desc: '开发流程、架构决策与排障手册' },
    { name: '会议纪要', spaceKey: 'meetings', type: '共享空间', pages: 312, updated: '2 天前', starred: false, desc: '周会、评审与复盘记录' },
    { name: '个人笔记', spaceKey: 'linyu-notes', type: '个人空间', pages: 18, updated: '5 天前', starred: false, desc: '仅自己可见' },
    { name: '已归档项目', spaceKey: 'archive-2025', type: '团队空间', pages: 42, updated: '2026-09-12', archived: true, starred: false, desc: '归档空间，只读' },
  ];

  readonly tree: TreeNode[] = [
    { id: DEMO.pageId, title: '产品需求总览', icon: 'tree', children: [
      { id: DEMO.childPageId, title: '发布流程规范', icon: 'doc', badge: '评审中', children: [
        { id: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c66', title: '发布检查清单', icon: 'doc', children: [] },
      ] },
      { id: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c67', title: '需求评审记录', icon: 'doc', children: [] },
    ] },
    { id: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c68', title: '设计决策', icon: 'tree', children: [
      { id: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c69', title: '信息架构 v2', icon: 'doc', children: [] },
    ] },
    { id: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c6a', title: '接口约定', icon: 'doc', badge: '草稿', children: [] },
  ];

  readonly page: PageRow = {
    id: DEMO.pageId,
    title: '产品需求总览',
    status: 'review',
    creator: '王敏',
    updated: '3 分钟前',
    words: 1842,
    version: 7,
    breadcrumb: ['产品规范', '需求文档', '产品需求总览'],
  };

  readonly versions: VersionRow[] = [
    { v: 7, author: '林雨', date: '2026-12-02 14:12', note: '补充发布检查项', delta: '+128 / −36', current: true },
    { v: 6, author: '王敏', date: '2026-12-01 16:40', note: '评审意见合并', delta: '+64 / −12' },
    { v: 5, author: '陈静', date: '2026-11-28 10:12', note: '初稿', delta: '+892 / −0' },
    { v: 4, author: '王敏', date: '2026-11-26 09:05', note: '', delta: '+120 / −18' },
  ];

  readonly comments: CommentRow[] = [
    { id: 'c1', author: '王敏', initial: '王', time: '12 分钟前', body: '这里需要补充一下 @陈静 那边的排期。', state: 'open', anchor: '发布流程' },
    { id: 'c2', author: '陈静', initial: '陈', time: '昨天 17:40', body: '排期已经确认，见下方链接。', state: 'open', anchor: '排期' },
    { id: 'c3', author: '林雨', initial: '林', time: '11-28 11:20', body: '术语已按术语表统一。', state: 'resolved', anchor: '' },
  ];

  readonly attachments: AttachmentRow[] = [
    { id: 'att-1', name: '发布流程图.png', type: '图片', size: '1.2 MB', by: '王敏', time: '12-01 16:40', version: 'v2', refs: 2 },
    { id: 'att-2', name: '需求评审记录.docx', type: '文档', size: '384 KB', by: '陈静', time: '11-28 10:12', version: 'v1', refs: 1 },
    { id: 'att-3', name: '接口约定.md', type: '文本', size: '12 KB', by: '林雨', time: '11-26 09:05', version: 'v3', refs: 0 },
  ];

  readonly members: MemberRow[] = [
    { userId: 'u-linyu', name: '林雨', email: 'linyu@acme.example', role: 'Admin', status: '正常', initial: '林' },
    { userId: 'u-wangmin', name: '王敏', email: 'wangmin@acme.example', role: 'Member', status: '正常', initial: '王' },
    { userId: 'u-chenjing', name: '陈静', email: 'chenjing@acme.example', role: 'Member', status: '正常', initial: '陈' },
    { userId: 'u-zhaolei', name: '赵磊', email: 'zhaolei@acme.example', role: 'Member', status: '待接受邀请', initial: '赵' },
    { userId: 'u-sunyue', name: '孙悦', email: 'sunyue@acme.example', role: 'Member', status: '已离职成员', initial: '孙' },
  ];

  readonly groups: GroupRow[] = [
    { name: 'org-admins', members: 2, system: true, desc: '系统组，组织管理员' },
    { name: 'all-members', members: 46, system: true, desc: '系统组，组织内全部成员' },
    { name: '设计评审组', members: 8, system: false, desc: '负责设计评审与规范维护' },
    { name: '发布负责人', members: 3, system: false, desc: '可发布产品规范空间页面' },
  ];

  readonly notifications: NotificationRow[] = [
    { id: 'n1', type: 'mention', actor: '王敏', text: '在「产品需求总览」中提到了你', time: '12 分钟前', unread: true },
    { id: 'n2', type: 'comment', actor: '陈静', text: '评论了你的页面「发布流程规范」', time: '1 小时前', unread: true },
    { id: 'n3', type: 'action', actor: '赵磊', text: '请求查看「接口约定」', time: '昨天 17:20', unread: false },
    { id: 'n4', type: 'share', actor: '王敏', text: '与你分享了「设计决策」', time: '11-28 09:10', unread: false },
  ];

  readonly templates: TemplateRow[] = [
    { id: 'tpl-1', name: '会议纪要', group: '系统模板', desc: '含议题、结论与待办', pages: '—' },
    { id: 'tpl-2', name: '决策记录', group: '系统模板', desc: '背景 / 选项 / 结论', pages: '—' },
    { id: 'tpl-3', name: '产品需求文档', group: '组织模板', desc: 'Acme 标准 PRD 模板', pages: '32' },
    { id: 'tpl-4', name: '发布检查清单', group: '空间模板', desc: '产品规范空间专用', pages: '8' },
  ];

  readonly labels: LabelRow[] = [
    { name: '发布流程', key: 'release', refs: 42 },
    { name: '设计规范', key: 'design', refs: 28 },
    { name: '接口约定', key: 'api-spec', refs: 17 },
    { name: '待复审', key: 'review-due', refs: 6 },
  ];

  readonly searchResults: SearchRow[] = [
    { title: '发布流程规范', snippet: '……在发起发布前，请确认 <mark>发布检查清单</mark> 全部通过，并由发布负责人签字。', meta: '产品规范 · 王敏 · 更新于 3 天前 · 产品规范 / 需求文档', archived: false },
    { title: '发布检查清单', snippet: '……<mark>发布流程</mark>中的每一步都需要留下记录，便于后续审计与回溯。', meta: '产品规范 · 林雨 · 更新于 1 天前 · 产品规范 / 需求文档', archived: false },
    { title: '版本发布约定（已归档）', snippet: '……历史 <mark>发布流程</mark> 约定，已由新规范替代。', meta: '工程手册 · 陈静 · 更新于 2026-08-12', archived: true },
  ];

  readonly drafts: DraftRow[] = [
    { title: '需求评审记录（草稿）', space: '产品规范', time: '14:22', conflict: false },
    { title: '接口约定（冲突副本 2026-12-02 13:40）', space: '产品规范', time: '13:40', conflict: true },
    { title: '周会纪要 12-01', space: '会议纪要', time: '昨天', conflict: false },
  ];

  readonly recents: RecentRow[] = [
    { title: '产品需求总览', space: '产品规范', time: '3 分钟前' },
    { title: '发布流程规范', space: '产品规范', time: '1 小时前' },
    { title: '接口约定', space: '产品规范', time: '昨天' },
    { title: '架构决策记录', space: '工程手册', time: '2 天前' },
  ];

  readonly trash: TrashRow[] = [
    { id: 'tr-1', title: '旧版发布流程', type: '页面', by: '林雨', time: '12-01', days: 28, path: '产品规范 / 需求文档' },
    { id: 'tr-2', title: '流程图-v1.png', type: '附件', by: '王敏', time: '11-28', days: 25, path: '产品规范 / 发布流程规范' },
    { id: 'tr-3', title: '关于排期的评论', type: '评论', by: '陈静', time: '11-26', days: 23, path: '产品规范 / 需求评审记录' },
  ];

  readonly audit: AuditRow[] = [
    { time: '2026-12-02 14:12', actor: '林雨', action: '发布页面', target: '产品需求总览', ip: '10.2.3.18' },
    { time: '2026-12-02 13:40', actor: '王敏', action: '更新权限', target: '发布流程规范', ip: '10.2.4.21' },
    { time: '2026-12-01 16:40', actor: '陈静', action: '删除附件', target: '流程图-v0.png', ip: '10.2.8.44' },
  ];

  sysOrgs: SysOrg[] = [
    { name: 'Acme 研发中心', orgKey: 'acme', status: 'Active', members: 46, spaces: 4, pages: 1240, created: '2026-03-02', owner: '林雨' },
    { name: 'Scrinalis_everyone', orgKey: 'scrinalis_everyone', status: 'Active', members: 1820, spaces: 6, pages: 96, created: '2026-01-01', owner: '平台运营' },
    { name: '设计评审组', orgKey: 'design-review', status: 'Active', members: 12, spaces: 2, pages: 210, created: '2026-06-18', owner: '王敏' },
    { name: 'Northwind 试点', orgKey: 'northwind', status: 'Suspended', members: 31, spaces: 3, pages: 540, created: '2026-08-09', owner: '赵磊' },
    { name: '旧项目归档区', orgKey: 'legacy-2024', status: 'ReadOnly', members: 8, spaces: 1, pages: 1880, created: '2025-11-20', owner: '陈静' },
    { name: 'Beta 试用', orgKey: 'beta-trial', status: 'Provisioning', members: 0, spaces: 0, pages: 0, created: '2026-12-02', owner: '孙悦' },
  ];

  sysUsers: SysUserRow[] = [
    { userId: 'u-linyu', name: '林雨', email: 'linyu@acme.example', status: 'Active', orgs: 3, lastLogin: '2 分钟前', sysadmin: true },
    { userId: 'u-wangmin', name: '王敏', email: 'wangmin@acme.example', status: 'Active', orgs: 2, lastLogin: '1 小时前', sysadmin: false },
    { userId: 'u-chenjing', name: '陈静', email: 'chenjing@acme.example', status: 'Active', orgs: 4, lastLogin: '昨天 17:40', sysadmin: false },
    { userId: 'u-zhaolei', name: '赵磊', email: 'zhaolei@acme.example', status: 'Disabled', orgs: 1, lastLogin: '2026-11-20', sysadmin: false },
    { userId: 'u-sunyue', name: '孙悦', email: 'sunyue@acme.example', status: 'PendingVerification', orgs: 0, lastLogin: '—', sysadmin: false },
  ];

  readonly sysAudit = [
    { time: '2026-12-02 18:20', actor: '林雨', action: 'sysadmin.orgAccess', org: 'Northwind 试点', target: '进入组织', ip: '10.2.3.18' },
    { time: '2026-12-02 18:12', actor: '林雨', action: 'sysadmin.permissionBypass', org: 'Acme 研发中心', target: '页面 · 产品需求总览', ip: '10.2.3.18' },
    { time: '2026-12-02 17:05', actor: '平台运营', action: 'org.suspend', org: 'Northwind 试点', target: '状态 Active → Suspended', ip: '10.9.1.7' },
    { time: '2026-12-02 16:40', actor: '平台运营', action: 'user.disable', org: '—', target: 'zhaolei@acme.example', ip: '10.9.1.7' },
    { time: '2026-12-01 11:20', actor: '平台运营', action: 'sysadmin.grant', org: '—', target: 'linyu@acme.example', ip: '10.9.1.7' },
  ];

  sysAdmins: SysAdminRow[] = [
    { userId: 'u-linyu', name: '林雨', email: 'linyu@acme.example', grantedBy: '平台运营', grantedAt: '2026-12-01 11:20', status: 'Active' },
    { userId: 'u-ops', name: '平台运营', email: 'ops@scrinalis.example', grantedBy: '系统引导', grantedAt: '2026-01-01 00:00', status: 'Active' },
  ];

  readonly sysOverview = { orgs: 6, activeOrgs: 3, users: 1936, pages: 3966, actions24h: 38, asOf: '2026-12-02 00:00' };

  readonly suggestions = ['产品需求总览', '发布流程规范', '发布检查清单', '需求评审记录', '接口约定', '设计决策'];

  /** 便捷取值：与原型 DEMO 常量对齐 */
  get pageId(): string { return DEMO.pageId; }
  get taskId(): string { return DEMO.taskId; }

  /** 当前默认落点（GET /me/home 的演示替身，TODO(api)） */
  get home(): { orgKey: string; spaceKey: string } {
    const org = this.orgs.find((o) => o.orgKey === this.me.defaultOrgKey) ?? this.orgs[0];
    return { orgKey: org.orgKey, spaceKey: org.defaultSpaceKey ?? 'everyone' };
  }
}

/* =============================================================================
 * API DTO 契约 —— 逐条对应《Scrinalis-02-实现方案与架构设计.md》v2.3 §3.8。
 * 字段名与后端 JSON 一致（camelCase）；分页统一 CursorPage。
 * ============================================================================= */

/** 统一分页信封（02 v2.3 §1.5）：cursor 不透明，前端不解析。 */
export interface CursorPage<T> {
  items: T[];
  page: { size: number; hasMore: boolean; nextCursor: string | null };
}

/** 组织。orgKey 只用于路由与展示，任何请求载荷不得携带。 */
export interface Org {
  orgKey: string;
  name: string;
  myRole: 'Admin' | 'Member';
  status: 'Active' | 'Provisioning' | 'ReadOnly' | 'Suspended';
  isDefault: boolean;
  defaultSpaceKey: string | null;
  createdAt: string;
}

export interface SpaceSummary {
  id: string;
  spaceKey: string;
  name: string;
  type: 'personal' | 'team' | 'shared';
  pageCount: number;
  myPermission: 'View' | 'Edit' | 'Manage';
  starred: boolean;
  archived: boolean;
  updatedAt: string;
}

export interface SpaceDetail extends SpaceSummary {
  description: string;
  defaultPermissionBaseline: 'all-members-view' | 'all-members-edit' | 'restricted';
  isDefaultSpace: boolean;
}

export interface PageSummary {
  id: string;
  title: string;
  spaceId: string;
  status: 'draft' | 'review' | 'published';
  version: number;
  updatedAt: string;
  updatedBy: string;
}

export interface PageDetail extends PageSummary {
  creator: string;
  wordCount: number;
  content: { version: number; blocks: Block[] };
  breadcrumb: string[];
}

/** 块模型（02 v2.3 §3.6）：20 类块封闭枚举。 */
export interface Block {
  blockId: string;
  type: string;
  attrs?: Record<string, unknown>;
  content?: string;
  children?: Block[];
}

export interface PageVersion {
  version: number;
  author: string;
  createdAt: string;
  note: string;
  wordDelta: { added: number; removed: number };
  isCurrent: boolean;
}

export interface Comment {
  id: string;
  author: string;
  authorInitial: string;
  body: string;
  state: 'open' | 'resolved';
  anchorText: string;
  createdAt: string;
}

export interface Attachment {
  id: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  sizeLabel: string;
  uploadedBy: string;
  uploadedAt: string;
  version: number;
  refs: number;
}

export interface Member {
  userId: string;
  name: string;
  email: string;
  role: 'Admin' | 'Member';
  status: 'active' | 'pending' | 'disabled';
  joinedAt: string;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  system: boolean;
}

export interface NotificationItem {
  id: string;
  type: 'mention' | 'comment' | 'share' | 'action';
  actor: string;
  text: string;
  createdAt: string;
  read: boolean;
  pageId: string | null;
}

export interface Label { id: string; name: string; key: string; refs: number; }
export interface TemplateSummary { id: string; name: string; scope: 'system' | 'org' | 'space'; description: string; usageCount: number; }
export interface RecentItem { pageId: string; title: string; spaceKey: string; spaceName: string; viewedAt: string; }
export interface DraftSummary { pageId: string; title: string; spaceName: string; updatedAt: string; conflict: boolean; baseVersion: number; }
export interface TrashItem { id: string; type: 'page' | 'attachment' | 'comment'; title: string; deletedBy: string; deletedAt: string; daysLeft: number; path: string; }
export interface AuditEntry { id: string; occurredAt: string; actor: string; action: string; targetType: string; targetLabel: string; ip: string; }
export interface SearchHit { pageId: string; title: string; snippetHtml: string; spaceKey: string; spaceName: string; updatedAt: string; archived: boolean; }
export interface InvitationItem { id: string; orgKey: string; orgName: string; from: string; expiresAt: string; }

/** 平台控制台（02 v2.3 §3.8.10）。 */
export interface SysOrgRow {
  orgKey: string; name: string; status: 'Active' | 'Suspended' | 'ReadOnly' | 'Provisioning';
  memberCount: number; spaceCount: number; pageCount: number; createdAt: string; ownerName: string;
  isPlatformDefault: boolean;
}
export interface SysUserRow {
  userId: string; name: string; email: string;
  status: 'Active' | 'Disabled' | 'PendingVerification';
  orgCount: number; lastLoginAt: string; isSystemAdmin: boolean;
}
export interface SysAdminRow { userId: string; name: string; email: string; grantedBy: string; grantedAt: string; status: 'Active' | 'Revoked'; }
export interface SysOverview { orgTotal: number; orgActive: number; userTotal: number; pageTotal: number; actions24h: number; dataAsOf: string; }

/** 当前用户（GET /me）。 */
export interface MeInfo {
  userId: string;
  name: string;
  email: string;
  isSystemAdmin: boolean;
  defaultOrgKey: string;
}

/* ---------------------------------------------------------------- 错误 */

/** 三档错误码（02 v2.3 §4.6.2）：A 档 20 条前端必须写分支。 */
export const A_ERROR_CODES = [
  // 通用 17（拦截器 switch）
  'AUTH_INVALID_CREDENTIALS', 'AUTH_TOKEN_EXPIRED', 'AUTH_TOKEN_INVALID', 'AUTH_RATE_LIMITED',
  'ACCOUNT_DISABLED', 'EMAIL_NOT_VERIFIED', 'ORG_KEY_TAKEN', 'MEMBERSHIP_EXISTS',
  'INVITATION_EXPIRED', 'ORG_UNAVAILABLE', 'ORG_CONTEXT_STALE', 'SPACE_KEY_TAKEN',
  'PAGE_VERSION_CONFLICT', 'PAGE_NOT_EDITABLE', 'UPLOAD_TOO_LARGE', 'UPLOAD_TYPE_REJECTED',
  'REQUEST_IDEMPOTENT_REPLAY',
  // 平台权限 3（独立分支）
  'SYSADMIN_REQUIRED', 'LAST_SYSADMIN_REMOVAL', 'SYSADMIN_SELF_REVOKE',
] as const;

export const B_ERROR_CODES = [
  'VALIDATION_FAILED', 'PASSWORD_WEAK', 'EMAIL_TAKEN', 'ORG_KEY_INVALID', 'SPACE_KEY_INVALID',
  'TITLE_TOO_LONG', 'CURSOR_INVALID', 'EXPORT_TASK_FAILED', 'LAST_ORG_MEMBERSHIP',
  'DEFAULT_SPACE_PROTECTED', 'ORG_NAME_REQUIRED', 'RESET_TOKEN_INVALID',
] as const;

/** 归一化错误（响应体五字段：code/message/fieldErrors/details/traceId）。 */
export interface ApiError {
  status: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  details?: Record<string, unknown>;
  traceId?: string;
}

/** 409 冲突响应（整页乐观锁，02 v2.3 §3.8 页面组）。 */
export interface ConflictPayload {
  serverBaseVersion: number;
  blockDiff: Array<{
    blockId: string;
    kind: 'modified' | 'added' | 'removed';
    mine?: Block;
    theirs?: Block;
  }>;
}

/** 请求选项。 */
export interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  idempotencyKey?: string;
  /** skipErrorToast=true 时由调用方自行处理错误（如 409 冲突流程）。 */
  silent?: boolean;
}

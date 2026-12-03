/* =============================================================================
 * 错误码与后端错误体契约（02 v2.3 §4.6）。
 * ============================================================================= */
import { A_ERROR_CODES, ApiError } from './api-types';

/** 后端错误响应体五字段（02 v2.3 §4.1）。 */
export interface ApiErrorPayload {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  details?: Record<string, unknown>;
  traceId?: string;
}

export type { ApiError };

export { A_ERROR_CODES };

/** 错误分档（03 v2.3 §6.1）：A=前端写专门分支；B=fieldErrors 落位；C=直接展示。 */
export type ErrorTier = 'A' | 'B' | 'C';

export function tierOf(code: string): ErrorTier {
  if ((A_ERROR_CODES as readonly string[]).includes(code)) return 'A';
  // B 档：表单校验类
  if (['VALIDATION_FAILED', 'PASSWORD_WEAK', 'EMAIL_TAKEN', 'ORG_KEY_INVALID', 'SPACE_KEY_INVALID',
    'TITLE_TOO_LONG', 'CURSOR_INVALID', 'EXPORT_TASK_FAILED', 'LAST_ORG_MEMBERSHIP',
    'DEFAULT_SPACE_PROTECTED', 'ORG_NAME_REQUIRED', 'RESET_TOKEN_INVALID'].includes(code)) return 'B';
  return 'C';
}

/** 错误分流动作（03 v2.3 §6.1 A 档 20 条落点）。 */
export interface ErrorAction {
  kind: 'toast' | 'banner' | 'inline' | 'redirect-login' | 'redirect-orgs' | 'conflict-flow' | 'none';
  /** redirect 类目标路由 */
  to?: string;
  /** banner / inline 展示的文案（默认用后端 message） */
  text?: string;
}

export function routeError(err: ApiError): ErrorAction {
  switch (err.code) {
    // ---- 鉴权类 → 登录页 ----
    case 'AUTH_TOKEN_EXPIRED':
    case 'AUTH_TOKEN_INVALID':
      return { kind: 'redirect-login' };
    case 'AUTH_INVALID_CREDENTIALS':
      return { kind: 'inline', text: err.message || '邮箱或密码错误' };
    case 'AUTH_RATE_LIMITED':
      return { kind: 'banner', text: err.message || '尝试次数过多，请稍后再试' };
    case 'ACCOUNT_DISABLED':
    case 'EMAIL_NOT_VERIFIED':
      return { kind: 'banner', text: err.message };

    // ---- 组织上下文 ----
    case 'ORG_CONTEXT_STALE':
    case 'ORG_UNAVAILABLE':
      return { kind: 'banner', text: err.message || '组织暂不可用' };
    case 'ORG_KEY_TAKEN':
      return { kind: 'inline', text: err.message || '该组织 Key 已被占用' };
    case 'MEMBERSHIP_EXISTS':
      return { kind: 'toast', text: err.message || '你已是该组织成员' };
    case 'INVITATION_EXPIRED':
      return { kind: 'banner', text: err.message || '邀请已过期' };

    // ---- 空间 / 页面 ----
    case 'SPACE_KEY_TAKEN':
      return { kind: 'inline', text: err.message || '该空间 Key 已被占用' };
    case 'PAGE_VERSION_CONFLICT':
      return { kind: 'conflict-flow' };
    case 'PAGE_NOT_EDITABLE':
      return { kind: 'toast', text: err.message || '你没有该页面的编辑权限' };

    // ---- 上传 ----
    case 'UPLOAD_TOO_LARGE':
      return { kind: 'toast', text: err.message || '文件超过 100MB 上限' };
    case 'UPLOAD_TYPE_REJECTED':
      return { kind: 'toast', text: err.message || '不支持的文件类型' };

    // ---- 平台权限三条（独立分支，不进通用 toast）----
    case 'SYSADMIN_REQUIRED':
      return { kind: 'redirect-login' }; // 03 #48 由 sysAdminGuard 兜底，这里仅接口直调时兜底
    case 'LAST_SYSADMIN_REMOVAL':
      return { kind: 'toast', text: err.message || '平台至少保留一名系统管理员' };
    case 'SYSADMIN_SELF_REVOKE':
      return { kind: 'toast', text: err.message || '不能撤销自己的系统管理员身份' };

    default:
      return { kind: 'none' };
  }
}

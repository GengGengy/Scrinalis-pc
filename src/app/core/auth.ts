/* =============================================================================
 * 会话与守卫 —— 对应原型守卫链（03 v2.3 §2.4）：
 *   authGuard → orgGuard → permissionGuard；/sys 用 authGuard → sysAdminGuard。
 * 演示实现：会话恒为已登录（原型首屏即登录态）；真实实现接 02 v2.3 §3.2
 * （access token 内存 signal + 单飞刷新，禁用 localStorage 存令牌）。
 * ============================================================================= */
import { Component, inject, Injectable, OnInit, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AppStore } from './store/app-store.service';
import { DemoData } from './demo-data';
import { UiState } from './ui-state.service';

@Injectable({ providedIn: 'root' })
export class AuthState {
  private readonly data = inject(DemoData);
  /** 演示：默认已登录。TODO(api)：接 POST /auth/login + TokenStore 内存 signal */
  readonly signedIn = signal(true);
  /**
   * 是否已确认进入组织（欢迎页下拉确认 / 10s 自动进入后置 true）。
   * 未确认前 authGuard 把一切 /o/*、/sys、/orgs 重定向回 /auth/welcome。
   * 持久化到 sessionStorage：刷新不重复出现欢迎页；关闭浏览器后重新打开才需要再选。
   * 登录成功 / 注册成功都会重置为 false（欢迎页只在「点登录按钮 / 注册完成」后出现）。
   */
  // TODO(api)：live 模式下 orgEntered 改由「GET /me 是否有有效会话 + 首次登录」推导；
  // sessionStorage 键可保留，或直接以 access token 有效性为准。
  readonly orgEntered = signal(readOrgEntered());
  readonly user = this.data.me;

  setOrgEntered(value: boolean): void {
    this.orgEntered.set(value);
    try {
      if (value) sessionStorage.setItem(ORG_ENTERED_KEY, 'true');
      else sessionStorage.removeItem(ORG_ENTERED_KEY);
    } catch { /* 忽略无痕模式 */ }
  }
}

const ORG_ENTERED_KEY = 'scr.org.entered';

function readOrgEntered(): boolean {
  try {
    return sessionStorage.getItem(ORG_ENTERED_KEY) === 'true';
  } catch {
    return false;
  }
}

/** 认证流程守卫：未登录 → 登录页；已登录但未确认进入组织 → 欢迎页（组织选择）。 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthState);
  const router = inject(Router);
  if (!auth.signedIn()) return router.parseUrl('/auth/login');
  const onAuthFlow = state.url.startsWith('/auth');
  if (!auth.orgEntered() && !onAuthFlow) return router.parseUrl('/auth/welcome');
  return true;
};

/** 非系统管理员 → #48 无权页（前端守卫只是体验优化，后端必须独立校验） */
export const sysAdminGuard: CanActivateFn = (_route, state) => {
  const ui = inject(UiState);
  const router = inject(Router);
  // 演示身份开关（?sys=1 / ?sys=0）：守卫先于 UiState.sync 执行，这里要显式处理
  const query = state.url.split('?')[1] ?? '';
  const q = new URLSearchParams(query);
  if (q.get('sys') === '1') ui.setSystemAdmin(true);
  if (q.get('sys') === '0') ui.setSystemAdmin(false);
  return ui.isSystemAdmin() ? true : router.parseUrl(`/o/${ui.orgKey()}/forbidden`);
};

/** 登录 / 根路径 / ** 兜底 → GET /me/home 的演示替身：默认组织默认空间（纯函数，勿在非注入上下文调用 inject） */
export function defaultHomeUrl(home: { orgKey: string; spaceKey: string }): string {
  return `/o/${home.orgKey}/spaces/${home.spaceKey}`;
}

/** #50 `**` / 根路径：已登录 → 默认组织默认空间；未登录 → 登录页（replaceUrl，不留历史） */
@Component({ template: '' })
export class HomeRedirectComponent implements OnInit {
  private readonly auth = inject(AuthState);
  private readonly store = inject(AppStore);
  private readonly router = inject(Router);
  ngOnInit(): void {
    if (!this.auth.signedIn()) {
      this.router.navigateByUrl('/auth/login', { replaceUrl: true });
      return;
    }
    // 已登录但还没确认进入组织 → 先到欢迎页做组织选择；
    // 已进入 → 落到「默认组织」的默认空间。
    // TODO(api)：defaultHome 改由 GET /me/home 返回（02 v2.3 §3.8.2），替换 store.defaultHome()。
    const url = this.auth.orgEntered()
      ? defaultHomeUrl(this.store.defaultHome())
      : '/auth/welcome';
    this.router.navigateByUrl(url, { replaceUrl: true });
  }
}

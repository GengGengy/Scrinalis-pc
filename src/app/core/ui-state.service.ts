/* =============================================================================
 * UI 全局状态 —— 对应原型 js/app.js 的 state / render() 上下文同步。
 *
 * 职责：
 *  - 从路由同步当前组织 / 空间上下文（原型 render() 的 params 回写逻辑）
 *  - 演示身份开关（系统管理员）、侧栏折叠、树展开态、保存状态机
 *  - Toast 队列（success 3s 自动消失、error 常驻需手动关闭）
 *
 * ⚠️ 身份与偏好只是前端演示态；真实实现读 GET /me.isSystemAdmin，
 *    权限一律以后端 `can` / 决策链为准（03 v2.3 §2.4、8.2 N37/N38）。
 * ============================================================================= */
import { computed, inject, Injectable, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { DemoData, TreeNode } from './demo-data';

export type ShellMode = 'auth' | 'sys' | 'org';
export type SaveState = 'clean' | 'dirty' | 'saving' | 'saved' | 'failed' | 'conflict';

export interface ToastItem {
  id: number;
  message: string;
  kind: 'success' | 'error' | '';
}

@Injectable({ providedIn: 'root' })
export class UiState {
  private readonly router: Router = inject(Router);
  readonly data = inject(DemoData);

  /* 当前上下文（由路由回写，等价原型 render() 的 params 回写） */
  readonly orgKey = signal<string>('scrinalis_everyone');
  readonly orgName = signal<string>('Scrinalis_everyone');
  readonly spaceKey = signal<string>('everyone');
  readonly spaceName = signal<string>('公共知识区');
  readonly pageId = signal<string | null>(null);
  readonly url = signal<string>('/');
  readonly mode = signal<ShellMode>('org');
  readonly isStandalone = computed(() => this.mode() === 'auth');
  readonly query = signal<Record<string, string>>({});

  /* 演示身份与偏好 */
  readonly isSystemAdmin = signal(this.readFlag('scr.ui.sysadmin'));
  readonly sidebarCollapsed = signal(this.readFlag('scr.ui.sidebar.collapsed'));
  readonly treeMode = signal<'tree' | 'recent' | 'favorites'>('tree');
  readonly saveState = signal<SaveState>('clean');

  /* 树展开态（localStorage 键 scr.tree.expanded.{orgKey}.{spaceKey}） */
  private readonly expandedCache = new Map<string, Set<string>>();
  readonly treeExpandedVersion = signal(0);

  /* Toast */
  readonly toasts = signal<ToastItem[]>([]);
  private toastSeq = 0;

  readonly isDefaultSpace = computed(() => {
    const org = this.currentOrg();
    return !!org?.defaultSpaceKey && org.defaultSpaceKey === this.spaceKey();
  });

  constructor() {
    // 初始上下文 = 用户默认组织与默认空间（等价原型启动逻辑）
    const initOrg = this.data.orgs.find((o) => o.orgKey === this.data.me.defaultOrgKey);
    if (initOrg) {
      this.orgKey.set(initOrg.orgKey);
      this.orgName.set(initOrg.name);
      this.spaceKey.set(initOrg.defaultSpaceKey ?? 'everyone');
      this.spaceName.set(initOrg.defaultSpaceName ?? '公共知识区');
    }
    // 演示身份开关：?sys=1 / ?sys=0（仅原型演示；真实实现读 GET /me.isSystemAdmin）
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationEnd) this.sync(e.urlAfterRedirects);
    });
    this.sync(this.router.url);
  }

  /* ---------------------------------------------------------------- 同步 */
  private sync(raw: string): void {
    const [pathPart, queryPart] = raw.split('?');
    const query: Record<string, string> = {};
    if (queryPart) {
      for (const kv of queryPart.split('&')) {
        const [k, v = ''] = kv.split('=');
        query[decodeURIComponent(k)] = decodeURIComponent(v);
      }
    }
    this.query.set(query);

    if (query['sys'] === '1') this.setSystemAdmin(true);
    if (query['sys'] === '0') this.setSystemAdmin(false);

    const path = pathPart.replace(/\/+$/, '') || '/';
    this.url.set(path);

    const mode: ShellMode = path.startsWith('/sys')
      ? 'sys'
      : path.startsWith('/auth') || path === '/unsupported-browser'
        ? 'auth'
        : 'org';
    this.mode.set(mode);

    const orgMatch = /\/o\/([^/]+)/.exec(path);
    if (orgMatch) {
      const key = decodeURIComponent(orgMatch[1]);
      this.orgKey.set(key);
      const org = this.data.orgs.find((o) => o.orgKey === key) ?? this.data.sysOrgs.find((o) => o.orgKey === key);
      if (org) this.orgName.set(org.name);
    }

    const spaceMatch = /\/spaces\/([^/]+)/.exec(path);
    if (spaceMatch) {
      const key = decodeURIComponent(spaceMatch[1]);
      this.spaceKey.set(key);
      const sp =
        key === 'everyone'
          ? this.data.everyoneSpace
          : this.data.spaces.find((x) => x.spaceKey === key);
      if (sp && 'name' in sp) this.spaceName.set(sp.name);
    } else if (mode === 'org') {
      // URL 无空间段（如 /o/{org}/home）：空间上下文重置为该组织默认空间，
      // 否则切换组织后残留上一个组织的 spaceKey/spaceName（bug：回到 everyone
      // 后新建页面仍会落到旧空间）。
      const org = this.data.orgs.find((o) => o.orgKey === this.orgKey());
      this.spaceKey.set(org?.defaultSpaceKey ?? 'everyone');
      this.spaceName.set(org?.defaultSpaceName ?? '公共知识区');
    }

    const pageMatch = /\/pages\/([^/]+)/.exec(path);
    this.pageId.set(pageMatch ? decodeURIComponent(pageMatch[1]) : null);
  }

  /* ------------------------------------------------------------ 身份/偏好 */
  private readFlag(key: string): boolean {
    try {
      return localStorage.getItem(key) === 'true';
    } catch {
      return false;
    }
  }

  private writeFlag(key: string, value: boolean): void {
    try {
      localStorage.setItem(key, String(value));
    } catch {
      /* 忽略无痕模式 */
    }
  }

  /** 主题偏好：写 localStorage 并立即应用到 <html data-theme>（偏好页即时生效）。 */
  setTheme(theme: 'light' | 'dark' | 'system'): void {
    try {
      localStorage.setItem('scr.theme', theme);
    } catch {
      /* 忽略无痕模式 */
    }
    const dark = theme === 'dark' ||
      (theme === 'system' && !!globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }

  setSystemAdmin(value: boolean): void {
    this.isSystemAdmin.set(value);
    this.writeFlag('scr.ui.sysadmin', value);
  }

  toggleSystemAdmin(): void {
    this.setSystemAdmin(!this.isSystemAdmin());
    this.toast(this.isSystemAdmin() ? '已切换为系统管理员身份（演示）' : '已退出系统管理员身份', 'success');
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update((v) => !v);
    this.writeFlag('scr.ui.sidebar.collapsed', this.sidebarCollapsed());
  }

  /* ------------------------------------------------------------------- 树 */
  treeData(): TreeNode[] {
    return this.spaceKey() === 'everyone' ? this.data.everyoneTree : this.data.tree;
  }

  private treeKey(): string {
    return `scr.tree.expanded.${this.orgKey()}.${this.spaceKey()}`;
  }

  private expandedSet(): Set<string> {
    const key = this.treeKey();
    if (!this.expandedCache.has(key)) {
      let stored: string[] = [];
      try {
        stored = JSON.parse(localStorage.getItem(key) ?? '[]');
      } catch {
        stored = [];
      }
      this.expandedCache.set(key, new Set(stored));
    }
    return this.expandedCache.get(key)!;
  }

  isExpanded(id: string): boolean {
    // 无持久化记录时默认展开至第 3 层（演示数据仅 3 层）
    try {
      if (!localStorage.getItem(this.treeKey())) return true;
    } catch {
      return true;
    }
    return this.expandedSet().has(id);
  }

  toggleExpanded(id: string): void {
    const set = this.expandedSet();
    if (set.has(id)) set.delete(id);
    else set.add(id);
    try {
      localStorage.setItem(this.treeKey(), JSON.stringify(Array.from(set)));
    } catch {
      /* 忽略 */
    }
    this.treeExpandedVersion.update((v) => v + 1);
  }

  /* ---------------------------------------------------------------- Toast */
  toast(message: string, kind: 'success' | 'error' | '' = ''): void {
    const host = this.toasts();
    if (host.length >= 3) host.shift();
    const id = ++this.toastSeq;
    this.toasts.set([...host, { id, message, kind }]);
    if (kind !== 'error') {
      setTimeout(() => this.dismissToast(id), 3000);
    }
  }

  dismissToast(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  /* ------------------------------------------------------------- 保存状态 */
  setSaveState(kind: SaveState): void {
    this.saveState.set(kind);
  }

  /* ------------------------------------------------------------------ 其他 */
  currentOrg() {
    return (
      this.data.orgs.find((o) => o.orgKey === this.orgKey()) ??
      this.data.sysOrgs.find((o) => o.orgKey === this.orgKey()) ??
      this.data.orgs[0]
    );
  }

  currentSpace() {
    return this.spaceKey() === 'everyone'
      ? this.data.everyoneSpace
      : this.data.spaces.find((x) => x.spaceKey === this.spaceKey());
  }
}

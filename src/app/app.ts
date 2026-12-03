import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { AppStore } from './core/store/app-store.service';
import { AuthState } from './core/auth';
import { UiState } from './core/ui-state.service';
import { IconComponent, ModalComponent } from './shared/ui';
import { TreeNodesComponent } from './features/tree-nodes';

/* =============================================================================
 * 应用壳 —— 逐条对应原型 app.js 的 topbar() / sidenav() / breadcrumb() / 横幅。
 * TopBar 六槽（通知/头像最右）、侧栏 280px 只由按钮折叠、40px 粘顶面包屑、唯一滚动区。
 * ============================================================================= */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, IconComponent, ModalComponent, TreeNodesComponent],
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  private readonly auth = inject(AuthState);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);

  /* 顶栏浮层开关 */
  readonly orgMenuOpen = signal(false);
  readonly userMenuOpen = signal(false);
  readonly searchFocus = signal(false);

  /* 搜索（200ms 防抖由输入事件驱动，演示版直接本地过滤） */
  readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('globalSearch');
  readonly searchText = signal('');
  readonly suggestions = computed(() => {
    const q = this.searchText().trim();
    if (q.length < 2) return [];
    return this.store.suggestions().filter((s) => s.includes(q)).slice(0, 6);
  });

  readonly isSys = computed(() => this.ui.mode() === 'sys');
  readonly isStandalone = computed(() => this.ui.mode() === 'auth');
  readonly isSpaceRoute = computed(() => /\/o\/[^/]+\/spaces\/[^/]+/.test(this.ui.url()));

  readonly orgMenuOrgs = computed(() => this.store.orgs());
  readonly unreadCount = computed(() => this.store.notifications().filter((n) => n.unread).length);

  /* 新建页面弹窗（含权限设置，03 v2.3 §2.5-E） */
  readonly createPageOpen = signal(false);
  readonly createPageTitle = signal('');
  readonly createPagePerm = signal<'inherit' | 'custom'>('inherit');
  readonly createPageBusy = signal(false);

  /* ------------------------------------------------------------------ 侧栏 */
  readonly orgNavItems = [
    { n: 13, label: '空间目录', ico: 'tree', url: '/o/{org}/spaces' },
    { n: 27, label: '搜索', ico: 'search', url: '/o/{org}/search' },
    { n: 28, label: '模板库', ico: 'doc', url: '/o/{org}/templates' },
    { n: 31, label: '收藏', ico: 'star', url: '/o/{org}/favorites' },
    { n: 32, label: '最近访问', ico: 'clock', url: '/o/{org}/recent' },
    { n: 33, label: '通知中心', ico: 'bell', url: '/o/{org}/notifications' },
    { n: 35, label: '我的草稿', ico: 'doc', url: '/o/{org}/drafts' },
    { n: 9, label: '组织与切换', ico: 'user', url: '/orgs' },
    { n: 36, label: '成员管理', ico: 'shield', url: '/o/{org}/admin/members' },
    { n: 43, label: '个人设置', ico: 'user', url: '/o/{org}/settings/profile' },
  ];

  readonly treeModes = ['tree', 'recent', 'favorites'] as const;

  readonly sysNavItems = [
    { n: 52, label: '平台概览', ico: 'tree', url: '/sys' },
    { n: 53, label: '组织管理', ico: 'doc', url: '/sys/orgs' },
    { n: 55, label: '全平台用户', ico: 'user', url: '/sys/users' },
    { n: 56, label: '全平台审计', ico: 'shield', url: '/sys/audit' },
    { n: 57, label: '系统管理员', ico: 'shield', url: '/sys/admins' },
  ];

  orgNavUrl(item: { url: string }): string {
    return item.url.replace('{org}', this.ui.orgKey());
  }

  orgNavActive(item: { url: string }): boolean {
    const target = this.orgNavUrl(item);
    const url = this.ui.url();
    if (target === '/orgs') return url === '/orgs' || url.startsWith('/orgs/');
    return url === target || url.startsWith(target + '/');
  }

  sysNavActive(item: { url: string }): boolean {
    const url = this.ui.url();
    if (item.url === '/sys') return url === '/sys';
    if (item.url === '/sys/orgs') return url === '/sys/orgs' || url.startsWith('/sys/orgs/');
    return url === item.url || url.startsWith(item.url + '/');
  }

  /* -------------------------------------------------------------- 面包屑 */
  readonly crumbs = computed(() => {
    const url = this.ui.url();
    const mode = this.ui.mode();
    const parts: { label: string; url?: string }[] = [];
    if (mode === 'sys') {
      if (url === '/sys') {
        parts.push({ label: '平台概览' });
      } else if (/^\/sys\/orgs\/[^/]+$/.test(url)) {
        parts.push({ label: '平台控制台', url: '/sys' });
        parts.push({ label: '组织管理', url: '/sys/orgs' });
        parts.push({ label: this.ui.orgKey() });
      } else {
        parts.push({ label: '平台控制台', url: '/sys' });
        parts.push({ label: this.sysCrumbName(url) });
      }
    } else if (/\/o\/[^/]+\/spaces\/[^/]+/.test(url)) {
      parts.push({ label: this.ui.spaceName(), url: `/o/${this.ui.orgKey()}/spaces/${this.ui.spaceKey()}` });
      if (/\/pages\/[^/]+/.test(url)) parts.push({ label: '需求文档' });
      const pageSuffix = url.match(/\/pages\/[^/]+\/(edit|history(\/compare)?|attachments|restrictions)?(\/|$)/);
      const pageLabel = pageSuffix && pageSuffix[1] ? this.pageCrumbName(url) : '产品需求总览';
      parts.push({ label: pageLabel });
    } else if (/\/settings\//.test(url)) {
      parts.push({ label: this.ui.orgName(), url: `/o/${this.ui.orgKey()}/home` });
      parts.push({ label: '个人设置' });
      parts.push({ label: this.settingsCrumbName(url) });
    } else {
      parts.push({ label: this.ui.orgName(), url: `/o/${this.ui.orgKey()}/home` });
      parts.push({ label: this.pageCrumbName(url) });
    }
    return parts;
  });

  private sysCrumbName(url: string): string {
    if (url.startsWith('/sys/orgs')) return '组织管理';
    if (url.startsWith('/sys/users')) return '全平台用户';
    if (url.startsWith('/sys/audit')) return '全平台审计';
    if (url.startsWith('/sys/admins')) return '系统管理员';
    return '平台控制台';
  }

  private settingsCrumbName(url: string): string {
    if (url.includes('settings/notifications')) return '通知偏好';
    if (url.includes('settings/preferences')) return '偏好';
    if (url.includes('settings/data')) return '数据与账号';
    return '资料';
  }

  private pageCrumbName(url: string): string {
    const table: [RegExp, string][] = [
      [/\/home$/, '组织主页'],
      [/\/onboarding/, '组织初始化引导'],
      [/\/spaces$/, '空间目录'],
      [/\/spaces\/new/, '新建空间'],
      [/\/pages\/[^/]+\/edit/, '页面编辑器'],
      [/\/history\/compare/, '版本对比'],
      [/\/history$/, '版本历史'],
      [/\/attachments/, '附件管理'],
      [/\/restrictions/, '页面权限'],
      [/\/permissions/, '空间权限'],
      [/\/settings/, '空间设置'],
      [/\/templates/, '模板库'],
      [/\/trash/, '回收站'],
      [/\/archive/, '空间归档视图'],
      [/\/search/, '搜索结果'],
      [/\/labels\/[^/]+/, '标签页'],
      [/\/labels$/, '标签管理'],
      [/\/favorites/, '收藏'],
      [/\/recent$/, '最近访问'],
      [/\/notifications$/, '通知中心'],
      [/\/workbox/, '待办与提及队列'],
      [/\/drafts$/, '我的草稿'],
      [/\/import/, '导入'],
      [/\/admin\/members/, '成员管理'],
      [/\/admin\/groups\/[^/]+/, '组详情'],
      [/\/admin\/groups$/, '组管理'],
      [/\/admin\/audit/, '审计日志'],
      [/\/admin\/settings/, '组织设置'],
      [/\/admin\/trash/, '组织回收站'],
      [/\/provisioning/, '组织初始化等待'],
      [/\/forbidden/, '无权访问'],
      [/\/not-found/, '内容不存在'],
    ];
    for (const [re, name] of table) if (re.test(url)) return name;
    return this.ui.spaceName();
  }

  /* ------------------------------------------------------------------ 动作 */
  toggleOrgMenu(): void {
    this.orgMenuOpen.update((v) => !v);
    this.userMenuOpen.set(false);
  }

  toggleUserMenu(): void {
    this.userMenuOpen.update((v) => !v);
    this.orgMenuOpen.set(false);
  }

  closeMenus(): void {
    this.orgMenuOpen.set(false);
    this.userMenuOpen.set(false);
  }

  /**
   * 演示身份切换（真实实现读 GET /me.isSystemAdmin，此处仅为原型演示开关）：
   *  - 普通 → 系统：进入平台控制台视角；
   *  - 系统 → 普通：若停留在 /sys，回到默认组织主页（避免停留在无权页面）。
   */
  toggleSysAdmin(): void {
    if (!this.ui.isSystemAdmin()) {
      this.ui.setSystemAdmin(true);
      this.ui.toast('已切换为系统管理员视角（演示）', 'success');
      return;
    }
    this.ui.setSystemAdmin(false);
    if (this.ui.mode() === 'sys') {
      const home = this.store.defaultHome();
      this.router.navigateByUrl(`/o/${home.orgKey}/home`, { replaceUrl: true });
    }
    this.ui.toast('已退出系统管理员身份', 'success');
  }

  switchOrg(orgKey: string): void {
    this.closeMenus();
    this.store.switchOrg(orgKey).then(() => this.router.navigateByUrl(`/o/${orgKey}/home`));
  }

  logout(): void {
    this.closeMenus();
    this.store.logout();
    this.auth.setOrgEntered(false); // 退出后重新登录要重新经过组织选择页
    this.router.navigateByUrl('/auth/login');
  }

  /* ----------------------------------------------------- 新建页面（含权限） */
  openCreatePage(): void {
    this.createPageTitle.set('');
    this.createPagePerm.set('inherit');
    this.createPageOpen.set(true);
  }

  async submitCreatePage(): Promise<void> {
    const title = this.createPageTitle().trim();
    if (!title) { this.ui.toast('请填写页面标题', 'error'); return; }
    this.createPageBusy.set(true);
    const spaceId = this.ui.spaceKey();
    const id = await this.store.createPage(spaceId, title, this.createPagePerm());
    this.createPageBusy.set(false);
    if (id) {
      this.createPageOpen.set(false);
      this.router.navigate(['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'pages', id, 'edit']);
    }
  }

  onSearchInput(value: string): void {
    this.searchText.set(value);
  }

  goSearch(q: string): void {
    this.searchText.set('');
    if (this.searchInput()) this.searchInput()!.nativeElement.value = '';
    this.closeMenus();
    this.router.navigateByUrl(`/o/${this.ui.orgKey()}/search?q=${encodeURIComponent(q)}`);
  }

  toggleTheme(theme: 'light' | 'dark' | 'system'): void {
    try {
      localStorage.setItem('scr.theme', theme);
    } catch { /* 忽略 */ }
    this.applyTheme();
    this.ui.toast(theme === 'dark' ? '已切换为暗色主题' : '已切换为亮色主题', 'success');
  }

  applyTheme(): void {
    let t = 'light';
    try {
      t = localStorage.getItem('scr.theme') || 'light';
    } catch { /* 忽略 */ }
    const dark = t === 'dark' || (t === 'system' && !!globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.closeMenus();
      this.searchText.set('');
    }
    if (event.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((event.target as HTMLElement).tagName)) {
      const input = this.searchInput();
      if (input) {
        event.preventDefault();
        input.nativeElement.focus();
      }
    }
    if (event.altKey && ['1', '2', '3'].includes(event.key)) {
      event.preventDefault();
      const id = { '1': 'topbar', '2': 'sidenav', '3': 'content' }[event.key]!;
      this.host.nativeElement.querySelector(`#${id}`)?.focus();
    }
  }

  isBackdrop(): boolean {
    return this.orgMenuOpen() || this.userMenuOpen();
  }

  demoToast(): void {
    this.ui.toast('已触发演示动作（原型对齐）', 'success');
  }

  constructor() {
    this.applyTheme();
  }
}

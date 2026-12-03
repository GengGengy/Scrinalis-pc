/* =============================================================================
 * 路由表 —— 逐条对齐 03 v2.3 §2.3（共 56 条 = 55 页面落点 + `**` 兜底）。
 * 原 #39 存储用量已删除且编号不复用；#52–#57 为 /sys 平台控制台（系统管理员）。
 * 守卫链：authGuard → orgGuard → permissionGuard（演示版），/sys 用 sysAdminGuard。
 * ============================================================================= */
import { Routes } from '@angular/router';
import { authGuard, HomeRedirectComponent, sysAdminGuard } from './core/auth';

export const routes: Routes = [
  /* ---------- #1–#8 认证与静态页（standalone，无壳） ---------- */
  { path: 'auth/login', canActivate: [authGuard], loadComponent: () => import('./features/auth.pages').then((m) => m.LoginPage), data: { routeNo: 1 } },
  { path: 'auth/register', canActivate: [authGuard], loadComponent: () => import('./features/auth.pages').then((m) => m.RegisterPage), data: { routeNo: 2 } },
  /* #3 邮箱验证页已删除（v2.3.1）：验证码合并进注册页，编号不复用 */
  { path: 'auth/welcome', canActivate: [authGuard], loadComponent: () => import('./features/auth.pages').then((m) => m.WelcomePage), data: { routeNo: 4 } },
  { path: 'auth/accept-invite', canActivate: [authGuard], loadComponent: () => import('./features/auth.pages').then((m) => m.AcceptInvitePage), data: { routeNo: 5 } },
  { path: 'auth/forgot-password', canActivate: [authGuard], loadComponent: () => import('./features/auth.pages').then((m) => m.ForgotPasswordPage), data: { routeNo: 6 } },
  { path: 'auth/reset-password', canActivate: [authGuard], loadComponent: () => import('./features/auth.pages').then((m) => m.ResetPasswordPage), data: { routeNo: 7 } },
  { path: 'unsupported-browser', loadComponent: () => import('./features/auth.pages').then((m) => m.UnsupportedBrowserPage), data: { routeNo: 8 } },

  /* ---------- #9–#12 / #27–#35 / #47 / #51 组织级页面 ---------- */
  { path: 'orgs', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.OrgListPage), data: { routeNo: 9 } },
  { path: 'orgs/new', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.OrgNewPage), data: { routeNo: 10 } },
  { path: 'o/:orgKey/home', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.OrgHomePage), data: { routeNo: 11 } },
  { path: 'o/:orgKey/onboarding', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.OnboardingPage), data: { routeNo: 12 } },
  { path: 'o/:orgKey/search', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.SearchPage), data: { routeNo: 27 } },
  { path: 'o/:orgKey/templates', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.OrgTemplatesPage), data: { routeNo: 28 } },
  { path: 'o/:orgKey/labels', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.LabelsPage), data: { routeNo: 29 } },
  { path: 'o/:orgKey/labels/:tag', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.LabelPage), data: { routeNo: 30 } },
  { path: 'o/:orgKey/favorites', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.FavoritesPage), data: { routeNo: 31 } },
  { path: 'o/:orgKey/recent', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.RecentPage), data: { routeNo: 32 } },
  { path: 'o/:orgKey/notifications', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.NotificationsPage), data: { routeNo: 33 } },
  { path: 'o/:orgKey/workbox', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.WorkboxPage), data: { routeNo: 34 } },
  { path: 'o/:orgKey/drafts', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.DraftsPage), data: { routeNo: 35 } },
  { path: 'o/:orgKey/import', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.ImportPage), data: { routeNo: 47 } },
  { path: 'o/:orgKey/provisioning', canActivate: [authGuard], loadComponent: () => import('./features/org.pages').then((m) => m.ProvisioningPage), data: { routeNo: 51 } },

  /* ---------- #13–#26 空间与页面 ---------- */
  { path: 'o/:orgKey/spaces', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.SpaceListPage), data: { routeNo: 13 } },
  { path: 'o/:orgKey/spaces/new', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.SpaceNewPage), data: { routeNo: 14 } },
  { path: 'o/:orgKey/spaces/:spaceKey', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.SpaceHomePage), data: { routeNo: 15 } },
  { path: 'o/:orgKey/spaces/:spaceKey/pages/:pageId', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.PageViewPage), data: { routeNo: 16 } },
  { path: 'o/:orgKey/spaces/:spaceKey/pages/:pageId/edit', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.PageEditPage), data: { routeNo: 17 } },
  { path: 'o/:orgKey/spaces/:spaceKey/pages/:pageId/history', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.PageHistoryPage), data: { routeNo: 18 } },
  { path: 'o/:orgKey/spaces/:spaceKey/pages/:pageId/history/compare', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.PageComparePage), data: { routeNo: 19 } },
  { path: 'o/:orgKey/spaces/:spaceKey/pages/:pageId/attachments', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.AttachmentsPage), data: { routeNo: 20 } },
  { path: 'o/:orgKey/spaces/:spaceKey/pages/:pageId/restrictions', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.PageRestrictionsPage), data: { routeNo: 21 } },
  { path: 'o/:orgKey/spaces/:spaceKey/permissions', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.SpacePermissionsPage), data: { routeNo: 22 } },
  { path: 'o/:orgKey/spaces/:spaceKey/settings', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.SpaceSettingsPage), data: { routeNo: 23 } },
  { path: 'o/:orgKey/spaces/:spaceKey/templates', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.SpaceTemplatesPage), data: { routeNo: 24 } },
  { path: 'o/:orgKey/spaces/:spaceKey/trash', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.SpaceTrashPage), data: { routeNo: 25 } },
  { path: 'o/:orgKey/spaces/:spaceKey/archive', canActivate: [authGuard], loadComponent: () => import('./features/space.pages').then((m) => m.SpaceArchivePage), data: { routeNo: 26 } },

  /* ---------- #36–#42 组织管理（Admin） ---------- */
  { path: 'o/:orgKey/admin/members', canActivate: [authGuard], loadComponent: () => import('./features/admin.pages').then((m) => m.MembersPage), data: { routeNo: 36 } },
  { path: 'o/:orgKey/admin/groups', canActivate: [authGuard], loadComponent: () => import('./features/admin.pages').then((m) => m.GroupsPage), data: { routeNo: 37 } },
  { path: 'o/:orgKey/admin/groups/:groupId', canActivate: [authGuard], loadComponent: () => import('./features/admin.pages').then((m) => m.GroupDetailPage), data: { routeNo: 38 } },
  { path: 'o/:orgKey/admin/audit', canActivate: [authGuard], loadComponent: () => import('./features/admin.pages').then((m) => m.OrgAuditPage), data: { routeNo: 40 } },
  { path: 'o/:orgKey/admin/settings', canActivate: [authGuard], loadComponent: () => import('./features/admin.pages').then((m) => m.OrgSettingsPage), data: { routeNo: 41 } },
  { path: 'o/:orgKey/admin/trash', canActivate: [authGuard], loadComponent: () => import('./features/admin.pages').then((m) => m.OrgTrashPage), data: { routeNo: 42 } },

  /* ---------- #43–#46 个人设置 ---------- */
  { path: 'o/:orgKey/settings/profile', canActivate: [authGuard], loadComponent: () => import('./features/settings.pages').then((m) => m.ProfileSettingsPage), data: { routeNo: 43 } },
  { path: 'o/:orgKey/settings/notifications', canActivate: [authGuard], loadComponent: () => import('./features/settings.pages').then((m) => m.NotificationSettingsPage), data: { routeNo: 44 } },
  { path: 'o/:orgKey/settings/preferences', canActivate: [authGuard], loadComponent: () => import('./features/settings.pages').then((m) => m.PreferencesPage), data: { routeNo: 45 } },
  { path: 'o/:orgKey/settings/data', canActivate: [authGuard], loadComponent: () => import('./features/settings.pages').then((m) => m.DataSettingsPage), data: { routeNo: 46 } },

  /* ---------- #48–#49 错误落点 ---------- */
  { path: 'o/:orgKey/forbidden', canActivate: [authGuard], loadComponent: () => import('./features/error.pages').then((m) => m.ForbiddenPage), data: { routeNo: 48 } },
  { path: 'o/:orgKey/not-found', canActivate: [authGuard], loadComponent: () => import('./features/error.pages').then((m) => m.NotFoundPage), data: { routeNo: 49 } },

  /* ---------- #52–#57 平台控制台（系统管理员） ---------- */
  { path: 'sys', canActivate: [authGuard, sysAdminGuard], loadComponent: () => import('./features/sys.pages').then((m) => m.SysOverviewPage), data: { routeNo: 52 } },
  { path: 'sys/orgs', canActivate: [authGuard, sysAdminGuard], loadComponent: () => import('./features/sys.pages').then((m) => m.SysOrgListPage), data: { routeNo: 53 } },
  { path: 'sys/orgs/:orgKey', canActivate: [authGuard, sysAdminGuard], loadComponent: () => import('./features/sys.pages').then((m) => m.SysOrgDetailPage), data: { routeNo: 54 } },
  { path: 'sys/users', canActivate: [authGuard, sysAdminGuard], loadComponent: () => import('./features/sys.pages').then((m) => m.SysUsersPage), data: { routeNo: 55 } },
  { path: 'sys/audit', canActivate: [authGuard, sysAdminGuard], loadComponent: () => import('./features/sys.pages').then((m) => m.SysAuditPage), data: { routeNo: 56 } },
  { path: 'sys/admins', canActivate: [authGuard, sysAdminGuard], loadComponent: () => import('./features/sys.pages').then((m) => m.SysAdminsPage), data: { routeNo: 57 } },

  /* ---------- #50 `**` 兜底：已登录 → 默认组织默认空间；未登录 → 登录页 ---------- */
  { path: '', pathMatch: 'full', component: HomeRedirectComponent },
  { path: '**', component: HomeRedirectComponent },
];

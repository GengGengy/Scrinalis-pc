/* =============================================================================
 * 个人设置（#43–#46）—— 资料 / 通知偏好 / 偏好 / 数据与账号。
 * 逐条对应原型 pages.js P[43]–P[46]；样式类名与 app.css 同源。
 * 布局共用 scr-settings-shell（左导航卡 + 右内容卡，max-width:720px）。
 * 数据一律读 AppStore 信号；默认组织 / 清除最近访问调用 Store 动作（toast 由 Store 负责）。
 * ============================================================================= */
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AppStore } from '../core/store/app-store.service';
import { UiState } from '../core/ui-state.service';
import { ModalComponent, PageComponent } from '../shared/ui';

type SettingsSection = 'profile' | 'notifications' | 'preferences' | 'data';

const SETTINGS_NAV: { key: SettingsSection; label: string; path: string }[] = [
  { key: 'profile', label: '资料', path: 'profile' },
  { key: 'notifications', label: '通知偏好', path: 'notifications' },
  { key: 'preferences', label: '偏好', path: 'preferences' },
  { key: 'data', label: '数据与账号', path: 'data' },
];

/** 设置四页共用布局：外层 scr-page + 左侧导航卡（当前项 is-active）+ 右内容卡 */
@Component({
  selector: 'scr-settings-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent],
  template: `
    <scr-page>
      <header class="page-header page-header--compact"><h1>个人设置</h1></header>
      <div class="grid" style="grid-template-columns:220px 1fr;gap:var(--scr-space-6)">
        <nav class="card" style="align-self:start" aria-label="个人设置导航">
          @for (item of nav; track item.key) {
            <a class="nav-link" [class.is-active]="item.key === active()"
               [routerLink]="'/o/' + ui.orgKey() + '/settings/' + item.path">{{ item.label }}</a>
          }
        </nav>
        <div class="card" style="max-width:720px"><ng-content /></div>
      </div>
    </scr-page>
  `,
})
export class SettingsShell {
  protected readonly ui = inject(UiState);
  protected readonly nav = SETTINGS_NAV;
  readonly active = input.required<SettingsSection>();
}

@Component({
  selector: 'scr-profile-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SettingsShell, ModalComponent],
  template: `
    <scr-settings-shell active="profile">
      <h2 class="section-title mt-0">资料</h2>
      <div class="row mb-6">
        @if (store.me().avatarDataUrl) {
          <img [src]="store.me().avatarDataUrl" alt="头像预览"
               style="width:var(--scr-size-avatar-lg);height:var(--scr-size-avatar-lg);border-radius:var(--scr-radius-full);object-fit:cover">
        } @else {
          <span class="avatar" style="width:var(--scr-size-avatar-lg);height:var(--scr-size-avatar-lg);font-size:var(--scr-text-base)">{{ store.me().initial }}</span>
        }
        <button class="btn btn--sm" type="button" (click)="avatarInput.click()">更换头像</button>
        <input #avatarInput type="file" accept="image/png,image/jpeg,image/webp" hidden
               (change)="onAvatarChosen($event)" aria-label="选择头像图片">
        <span class="hint">PNG / JPEG / WebP，不超过 2MB。</span>
      </div>
      <div class="field">
        <label for="display-name">显示名</label>
        <input class="input" id="display-name" [value]="name()" (input)="onName($event)" aria-label="显示名" maxlength="64">
        <span class="hint">头像与显示名会同步到顶栏与评论署名。</span>
      </div>
      <div class="field">
        <label for="email">邮箱</label>
        <input class="input" id="email" [value]="store.me().email" disabled aria-label="邮箱">
        <button class="btn btn--sm" type="button" (click)="openEmail()">更换邮箱</button>
        <span class="hint">更换邮箱需要输入当前密码确认，并向新地址发送验证邮件。</span>
      </div>
      <div class="row">
        <button class="btn btn--primary" type="button" [disabled]="name().trim() === store.me().name" (click)="save()">保存更改</button>
        <button class="btn" type="button" (click)="openPassword()">修改密码</button>
      </div>
    </scr-settings-shell>

    @if (emailOpen()) {
      <scr-modal (closed)="emailOpen.set(false)">
        <h2>更换邮箱</h2>
        <div class="field">
          <label>新邮箱</label>
          <input class="input" type="email" placeholder="name@example.com" aria-label="新邮箱" [value]="newEmail()" (input)="newEmail.set($any($event.target).value)">
        </div>
        <div class="field">
          <label>当前密码（确认身份）</label>
          <input class="input" type="password" aria-label="当前密码" [value]="confirmPwd()" (input)="confirmPwd.set($any($event.target).value)">
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="emailOpen.set(false)">取消</button>
          <button type="button" class="btn btn--primary" (click)="submitEmail()">确认更换</button>
        </div>
      </scr-modal>
    }
    @if (passwordOpen()) {
      <scr-modal (closed)="passwordOpen.set(false)">
        <h2>修改密码</h2>
        <div class="field">
          <label>当前密码</label>
          <input class="input" type="password" aria-label="当前密码" [value]="oldPwd()" (input)="oldPwd.set($any($event.target).value)">
        </div>
        <div class="field">
          <label>新密码（至少 8 位）</label>
          <input class="input" type="password" aria-label="新密码" [value]="newPwd()" (input)="newPwd.set($any($event.target).value)">
        </div>
        <div class="field">
          <label>确认新密码</label>
          <input class="input" type="password" aria-label="确认新密码" [value]="confirmPwd()" (input)="confirmPwd.set($any($event.target).value)">
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="passwordOpen.set(false)">取消</button>
          <button type="button" class="btn btn--primary" (click)="submitPassword()">确认修改</button>
        </div>
      </scr-modal>
    }
  `,
})
export class ProfileSettingsPage {
  protected readonly store = inject(AppStore);
  protected readonly ui = inject(UiState);
  protected readonly name = signal(this.store.me().name);

  protected readonly avatarInput?: HTMLInputElement;
  protected readonly emailOpen = signal(false);
  protected readonly passwordOpen = signal(false);
  protected readonly newEmail = signal('');
  protected readonly oldPwd = signal('');
  protected readonly newPwd = signal('');
  protected readonly confirmPwd = signal('');

  protected onName(e: Event): void {
    this.name.set((e.target as HTMLInputElement).value);
  }

  protected save(): void {
    void this.store.updateProfile(this.name());
  }

  protected onAvatarChosen(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      this.ui.toast('仅支持 PNG / JPEG / WebP（UPLOAD_TYPE_REJECTED）', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => void this.store.updateAvatar(String(reader.result), file.name);
    reader.readAsDataURL(file);
    // TODO(api)：live 模式改为走 attachmentInit/Complete 上传拿 fileId，再 PATCH /me { avatarFileId }；
    // 头像展示由后端返回 URL（MeInfo.avatarUrl），不再用 dataURL。
    input.value = '';
  }

  protected openEmail(): void {
    this.newEmail.set('');
    this.confirmPwd.set('');
    this.emailOpen.set(true);
  }

  protected async submitEmail(): Promise<void> {
    const ok = await this.store.updateEmail(this.newEmail(), this.confirmPwd());
    if (ok) this.emailOpen.set(false);
  }

  protected openPassword(): void {
    this.oldPwd.set('');
    this.newPwd.set('');
    this.confirmPwd.set('');
    this.passwordOpen.set(true);
  }

  protected async submitPassword(): Promise<void> {
    const ok = await this.store.changePassword(this.oldPwd(), this.newPwd(), this.confirmPwd());
    if (ok) this.passwordOpen.set(false);
  }
}

/** 通知事件键（02 v2.3 §3.8.8a 9 键 + 原型「页面分享给我」= page.shared，共 10 键） */
const NOTIFICATION_EVENTS: { key: string; label: string; on: boolean }[] = [
  { key: 'comment.mention', label: '我被 @ 提及', on: true },
  { key: 'comment.reply', label: '我的评论被回复', on: true },
  { key: 'page.shared', label: '页面分享给我', on: true },
  { key: 'page.permissionChanged', label: '我可见的页面权限变更', on: true },
  { key: 'page.updated', label: '我关注/收藏的页面被更新', on: false },
  { key: 'page.moved', label: '我关注的页面被移动', on: false },
  { key: 'org.invitation', label: '收到组织邀请', on: true },
  { key: 'org.memberJoined', label: '组织有新成员加入（仅 Admin）', on: false },
  { key: 'org.roleChanged', label: '我的角色被变更', on: true },
  { key: 'comment.resolved', label: '我参与的评论被解决', on: false },
];

@Component({
  selector: 'scr-notification-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SettingsShell],
  template: `
    <scr-settings-shell active="notifications">
      <h2 class="section-title mt-0">通知偏好</h2>
      @for (ev of events(); track ev.key) {
        <div class="grant-row">
          <span class="grow">{{ ev.label }}</span>
          <label class="checkbox"><input type="checkbox" [checked]="ev.on" (change)="toggle(ev.key, $event)"> 开启</label>
        </div>
      }
      <div class="field mt-6">
        <label for="digest-mode">汇总模式</label>
        <select class="select" id="digest-mode" aria-label="汇总模式" [value]="digestMode()" (change)="onDigest($event)">
          <option value="immediate">实时（每条即时送达）</option>
          <option value="hourly">每小时汇总</option>
          <option value="daily">每日汇总</option>
        </select>
        <span class="hint">immediate / hourly / daily，契约见 02 v2.3 §3.8.8a。</span>
      </div>
      <div class="row">
        <button class="btn btn--primary" type="button" (click)="save()">保存更改</button>
      </div>
    </scr-settings-shell>
  `,
})
export class NotificationSettingsPage {
  protected readonly ui = inject(UiState);
  protected readonly events = signal(NOTIFICATION_EVENTS.map((e) => ({ ...e })));
  protected readonly digestMode = signal<'immediate' | 'hourly' | 'daily'>('immediate');

  protected toggle(key: string, e: Event): void {
    const on = (e.target as HTMLInputElement).checked;
    this.events.update((list) => list.map((ev) => (ev.key === key ? { ...ev, on } : ev)));
  }

  protected onDigest(e: Event): void {
    const value = (e.target as HTMLSelectElement).value as 'immediate' | 'hourly' | 'daily';
    this.digestMode.set(value);
  }

  protected save(): void {
    this.ui.toast('通知偏好已保存（演示）', 'success');
  }
}

type Theme = 'system' | 'light' | 'dark';

function readTheme(): Theme {
  try {
    const v = localStorage.getItem('scr.theme');
    return v === 'system' || v === 'light' || v === 'dark' ? v : 'light';
  } catch {
    return 'light';
  }
}

@Component({
  selector: 'scr-preferences-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SettingsShell],
  template: `
    <scr-settings-shell active="preferences">
      <h2 class="section-title mt-0">偏好</h2>
      <div class="field">
        <label for="default-org">默认组织</label>
        <select class="select" id="default-org" aria-label="默认组织" [value]="defaultOrgKey()" (change)="onOrg($event)">
          @for (org of store.orgs(); track org.orgKey) {
            <option [value]="org.orgKey" [selected]="org.orgKey === defaultOrgKey()">
              {{ org.name }}（默认空间：{{ org.defaultSpaceName || '—' }}）
            </option>
          }
        </select>
        <span class="hint">登录后进入该组织的默认空间；不会改变当前所在的组织。</span>
      </div>
      <div class="field">
        <label>主题</label>
        <div class="row">
          @for (t of themes; track t.value) {
            <label class="checkbox">
              <input type="radio" name="theme" [value]="t.value" [checked]="t.value === theme()" (change)="setTheme(t.value)"> {{ t.label }}
            </label>
          }
        </div>
        <span class="hint">个人偏好，持久化到 localStorage 键 scr.theme，不跟随组织设置；切换立即生效。</span>
      </div>
      <div class="field">
        <label for="language">语言</label>
        <select class="select" id="language" aria-label="语言" (change)="onLanguage($event)">
          <option value="zh-CN" [selected]="true">中文（简体）</option>
          <option value="en-US" disabled>English（即将支持）</option>
          <option value="ja-JP" disabled>日本語（即将支持）</option>
        </select>
        <span class="hint">当前版本仅支持中文；多语言在 i18n 抽取后开放。</span>
      </div>
      <div class="popover__sep"></div>
      <div class="row">
        <button class="btn" type="button" (click)="clearRecents()">清除最近访问</button>
      </div>
    </scr-settings-shell>
  `,
})
export class PreferencesPage {
  protected readonly store = inject(AppStore);
  protected readonly ui = inject(UiState);
  protected readonly defaultOrgKey = signal(this.store.me().defaultOrgKey);
  protected readonly theme = signal<Theme>(readTheme());
  protected readonly themes: { value: Theme; label: string }[] = [
    { value: 'system', label: '跟随系统' },
    { value: 'light', label: '亮色' },
    { value: 'dark', label: '暗色' },
  ];

  /** 默认组织下拉：变更立即生效（不再需要单独点保存），Store 会 toast 并同步落点。 */
  protected onOrg(e: Event): void {
    const key = (e.target as HTMLSelectElement).value;
    this.defaultOrgKey.set(key);
    void this.store.setDefaultOrg(key);
  }

  /** 主题切换立即应用（UiState.setTheme 写 localStorage 并更新 <html data-theme>）。 */
  protected setTheme(value: Theme): void {
    this.theme.set(value);
    this.ui.setTheme(value);
    this.ui.toast(value === 'dark' ? '已切换为暗色主题' : value === 'light' ? '已切换为亮色主题' : '已跟随系统主题', 'success');
  }

  protected onLanguage(e: Event): void {
    const value = (e.target as HTMLSelectElement).value;
    if (value !== 'zh-CN') {
      this.ui.toast('当前版本仅支持中文（i18n 抽取后开放）', 'error');
    }
    // 语言只有中文可用：选择框始终回到 zh-CN
    (e.target as HTMLSelectElement).value = 'zh-CN';
  }

  protected clearRecents(): void {
    void this.store.clearRecents();
  }
}

@Component({
  selector: 'scr-data-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SettingsShell, ModalComponent],
  template: `
    <scr-settings-shell active="data">
      <h2 class="section-title mt-0">数据与账号</h2>
      <div class="row row--between">
        <div><strong>注销账号</strong><div class="subtle">提交后有 7 天冷静期，期间重新登录即可撤销；冷静期结束后账号与内容按保留期清理。</div></div>
        <button class="btn btn--danger-text" type="button" (click)="openCloseAccount()">申请注销</button>
      </div>
      <div class="popover__sep"></div>
      <div>
        <strong>条款确认记录</strong>
        <div class="subtle mt-2">服务条款 v2 · 2026-03-12 {{ store.me().termsVersion ? '已确认' : '未确认' }}</div>
      </div>
    </scr-settings-shell>

    @if (confirmOpen()) {
      <scr-modal (closed)="confirmOpen.set(false)">
        <h2>申请注销账号</h2>
        <div class="banner banner--danger">注销后有 7 天冷静期：期间重新登录可撤销；冷静期结束后账号不可恢复，你创建的内容归属与清理规则见服务条款 v2。</div>
        <div class="field mt-4">
          <label>在下方输入「注销」以确认</label>
          <input class="input" aria-label="确认注销" [value]="confirmText()" (input)="confirmText.set($any($event.target).value)">
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="confirmOpen.set(false)">取消</button>
          <button type="button" class="btn btn--danger-text" [disabled]="confirmText() !== '注销' || closing()" (click)="submitClose()">
            {{ closing() ? '提交中…' : '确认申请注销' }}
          </button>
        </div>
      </scr-modal>
    }
  `,
})
export class DataSettingsPage {
  private readonly router = inject(Router);
  protected readonly store = inject(AppStore);
  protected readonly confirmOpen = signal(false);
  protected readonly confirmText = signal('');
  protected readonly closing = signal(false);

  protected openCloseAccount(): void {
    this.confirmText.set('');
    this.confirmOpen.set(true);
  }

  protected async submitClose(): Promise<void> {
    this.closing.set(true);
    const ok = await this.store.closeAccount();
    this.closing.set(false);
    if (ok) {
      this.confirmOpen.set(false);
      this.router.navigateByUrl('/auth/login', { replaceUrl: true });
    }
  }
}

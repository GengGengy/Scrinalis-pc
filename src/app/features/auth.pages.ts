/* =============================================================================
 * 认证与静态页 —— 路由 #1–#8（standalone，无壳），对应原型 pages.js P[1]…P[8]。
 * 模板结构 / class / 文案 / aria-label 逐字对齐原型；交互全部走 AppStore 真实动作：
 *  - 登录 → store.login()：失败展示 sessionError().message（AUTH_INVALID_CREDENTIALS），
 *    提交中 sessionLoading() 转圈态；成功 → /auth/welcome（replaceUrl）
 *  - 注册（v2.3.1）：显示名/邮箱/密码/验证码/条款 全部在注册页完成；成功直达 #4
 *  - #4 组织选择欢迎页：下拉选择组织（GET /me/orgs），10s 无操作自动进入选中组织；
 *    确认进入前 authGuard 阻止访问一切主菜单路由
 *  - #5 接受邀请 → store.acceptInvitation(id)，成功后 /orgs
 * ============================================================================= */
import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, WritableSignal, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AppStore } from '../core/store/app-store.service';
import { AuthState } from '../core/auth';
import { UiState } from '../core/ui-state.service';
import { BadgeComponent, BannerComponent, IconComponent, PageComponent, StateViewComponent } from '../shared/ui';

/* ---------------------------------------------------------------- #1 登录 */
@Component({
  selector: 'scr-auth-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="form-narrow"><div class="form-card">
      <div class="row mb-6"><span class="topbar__mark">S</span><strong style="font-size:var(--scr-text-xl)">Scrinalis</strong></div>
      <h1>登录</h1><p class="form-card__sub">使用工作邮箱登录你的组织。</p>
      <div class="form-error" role="alert" [hidden]="!store.sessionError()">{{ store.sessionError()?.message }}</div>
      <div class="field">
        <label>邮箱</label>
        <input class="input" type="email" placeholder="name@example.com" aria-label="邮箱"
          [class.is-invalid]="!!emailError() || !!store.sessionError()" [value]="email()" (input)="onEmail($event)">
        <span class="error"><span [hidden]="!emailError()">{{ emailError() }}</span></span>
      </div>
      <div class="field">
        <label>密码</label>
        <input class="input" type="password" placeholder="输入密码" aria-label="密码"
          [class.is-invalid]="!!passwordError() || !!store.sessionError()" [value]="password()" (input)="onPassword($event)">
        <span class="error"><span [hidden]="!passwordError()">{{ passwordError() }}</span></span>
      </div>
      <div class="row row--between mb-6">
        <label class="checkbox"><input type="checkbox" [checked]="rememberMe()" (change)="rememberMe.set($any($event.target).checked)"> 记住我</label>
        <a [routerLink]="['/auth/forgot-password']">忘记密码？</a>
      </div>
      <button type="button" class="btn btn--primary btn--block btn--lg" [disabled]="store.sessionLoading()" (click)="login()">
        {{ store.sessionLoading() ? '登录中…' : '登录' }}</button>
      <p class="hint mt-4">演示口令：demo1234（任意邮箱）</p>
      <p class="subtle mt-6" style="font-size:var(--scr-text-sm)">还没有账号？<a [routerLink]="['/auth/register']">注册</a></p>
    </div></div>
  `,
})
export class LoginPage {
  private readonly router = inject(Router);
  readonly store = inject(AppStore);
  private readonly auth = inject(AuthState);

  readonly email = signal('');
  readonly password = signal('');
  readonly rememberMe = signal(false);
  readonly emailError = signal('');
  readonly passwordError = signal('');

  protected onEmail(e: Event): void {
    this.email.set((e.target as HTMLInputElement).value);
    if (this.emailError()) this.emailError.set('');
  }

  protected onPassword(e: Event): void {
    this.password.set((e.target as HTMLInputElement).value);
    if (this.passwordError()) this.passwordError.set('');
  }

  async login(): Promise<void> {
    // 提交前本地校验：邮箱格式 + 密码非空（02 §2.5.1 前端预校验，后端仍会独立校验）
    const email = this.email().trim();
    this.emailError.set(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : '请输入有效邮箱地址');
    this.passwordError.set(this.password() ? '' : '请输入密码');
    if (this.emailError() || this.passwordError()) return;
    const ok = await this.store.login(email, this.password(), this.rememberMe());
    if (ok) {
      this.auth.setOrgEntered(false); // 每次点「登录」都重新经过组织选择页
      this.router.navigateByUrl('/auth/welcome', { replaceUrl: true });
    }
  }
}

/* ---------------------------------------------------------------- #2 注册 */
@Component({
  selector: 'scr-auth-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="form-narrow"><div class="form-card">
      <h1>注册</h1><p class="form-card__sub">注册并验证邮箱后，直接选择组织进入。</p>
      <div class="field">
        <label>显示名</label>
        <input class="input" placeholder="你的姓名" aria-label="显示名" [value]="name()" (input)="onField($event, name)">
      </div>
      <div class="field">
        <label>邮箱</label>
        <input class="input" type="email" placeholder="name@example.com" aria-label="邮箱"
          [class.is-invalid]="!!emailError()" [value]="email()" (input)="onField($event, email)">
        <span class="error"><span [hidden]="!emailError()">{{ emailError() }}</span></span>
      </div>
      <div class="field">
        <label>密码</label>
        <input class="input" type="password" placeholder="至少 8 位" aria-label="密码"
          [class.is-invalid]="!!passwordError()" [value]="password()" (input)="onField($event, password)">
        <span class="error"><span [hidden]="!passwordError()">{{ passwordError() }}</span></span>
      </div>
      <div class="field">
        <label>邮箱验证码</label>
        <div class="row" style="gap:var(--scr-space-2)">
          <input class="input grow" inputmode="numeric" maxlength="6" placeholder="6 位验证码" aria-label="邮箱验证码"
            [class.is-invalid]="!!codeError()" [value]="code()" (input)="onField($event, code)">
          <button type="button" class="btn" [disabled]="cooldown() > 0" (click)="sendCode()">
            {{ cooldown() > 0 ? cooldown() + 's 后重发' : '发送验证码' }}
          </button>
        </div>
        <span class="error"><span [hidden]="!codeError()">{{ codeError() }}</span></span>
        <span class="hint">演示模式：任意 6 位数字均可通过；真实实现由后端发送并校验（60 秒重发间隔）。</span>
      </div>
      <label class="checkbox mb-2"><input type="checkbox" [checked]="agree()" (change)="agree.set($any($event.target).checked)">
        我已阅读并同意服务条款与隐私政策（v2 · 2026-03-12）</label>
      <span class="error"><span [hidden]="!agreeError()">{{ agreeError() }}</span></span>
      <button type="button" class="btn btn--primary btn--block btn--lg" (click)="register()">注册并进入组织选择</button>
      <p class="subtle mt-6" style="font-size:var(--scr-text-sm)">已有账号？<a [routerLink]="['/auth/login']">登录</a></p>
    </div></div>
  `,
})
export class RegisterPage {
  private readonly router = inject(Router);
  private readonly ui = inject(UiState);
  private readonly auth = inject(AuthState);

  readonly name = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly code = signal('');
  readonly agree = signal(false);
  readonly emailError = signal('');
  readonly passwordError = signal('');
  readonly codeError = signal('');
  readonly agreeError = signal('');
  readonly cooldown = signal(0);
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  /** 统一输入处理：更新 signal 并即时清掉对应错误。 */
  onField(e: Event, target: WritableSignal<string>): void {
    target.set((e.target as HTMLInputElement).value);
    this.emailError.set('');
    this.passwordError.set('');
    this.codeError.set('');
  }

  /** 发送验证码：60 秒重发间隔（02 §2.5.2）。 */
  sendCode(): void {
    const email = this.email().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.emailError.set('请先填写有效邮箱地址');
      return;
    }
    if (this.cooldown() > 0) return;
    this.ui.toast('验证码已发送至 ' + email, 'success');
    this.cooldown.set(60);
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
    this.cooldownTimer = setInterval(() => {
      const next = this.cooldown() - 1;
      this.cooldown.set(next);
      if (next <= 0 && this.cooldownTimer) { clearInterval(this.cooldownTimer); this.cooldownTimer = null; }
    }, 1000);
  }

  register(): void {
    const email = this.email().trim();
    const pwd = this.password();
    this.emailError.set(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : '请输入有效邮箱地址');
    this.passwordError.set(pwd.length >= 8 ? '' : '密码至少 8 位');
    this.codeError.set(/^\d{6}$/.test(this.code()) ? '' : '请输入 6 位邮箱验证码');
    this.agreeError.set(this.agree() ? '' : '请先阅读并同意服务条款与隐私政策');
    if (this.emailError() || this.passwordError() || this.codeError() || this.agreeError()) return;
    // TODO(api)：POST /auth/register + POST /auth/verify-email { token: code }（02 v2.3 §2.5）
    this.auth.setOrgEntered(false); // 注册完成后同样经过组织选择页
    this.ui.toast('注册成功，已自动加入默认组织', 'success');
    this.router.navigateByUrl('/auth/welcome', { replaceUrl: true });
  }
}

/* #3「邮箱验证完成」页已删除（v2.3.1）：验证码合并进注册页，服务条款在注册页勾选，
 * 注册成功后直达 #4 组织选择欢迎页。路由编号 #3 保留不复用。 */

/* ---------------------------------------------------- #4 组织选择欢迎页 */
@Component({
  selector: 'scr-auth-welcome',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BadgeComponent, IconComponent],
  template: `
    <div class="form-narrow"><div class="form-card welcome-card">
      <div class="empty-state__art" aria-hidden="true">✓</div>
      <h1 class="mt-6">选择要进入的组织</h1>
      <p class="form-card__sub">已加入 {{ orgs().length }} 个组织。不选择时，{{ countdown() }} 秒后自动进入默认组织。</p>

      <!-- 组织下拉（数据来自 GET /me/orgs；演示为 Store 种子） -->
      <div class="org-picker" style="position:relative;width:100%;max-width:420px;margin:0 auto;text-align:left">
        <button type="button" class="btn org-picker__toggle" style="width:100%;justify-content:space-between;min-height:44px"
                (click)="pickerOpen.set(!pickerOpen())" [attr.aria-expanded]="pickerOpen()"
                aria-label="选择组织" aria-haspopup="listbox">
          <span class="row" style="gap:var(--scr-space-2);overflow:hidden">
            <span style="font-weight:600">{{ selected()?.name || '请选择组织' }}</span>
            @if (selected()?.orgKey === store.me().defaultOrgKey) {
              <scr-badge text="默认组织" kind="accent" />
            }
          </span>
          <scr-icon name="chevron-down" />
        </button>
        @if (pickerOpen()) {
          <div class="popover org-picker__list" role="listbox" style="width:100%;left:0">
            @for (o of orgs(); track o.orgKey) {
              <button type="button" class="popover__item" role="option" [attr.aria-selected]="selectedKey() === o.orgKey"
                      (click)="pick(o.orgKey)">
                <span class="grow" style="min-width:0">
                  <span style="font-weight:600;white-space:nowrap">{{ o.name }}</span><br>
                  <span class="sub mono" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block">{{ o.orgKey }} · 默认空间：{{ o.defaultSpaceName || '—' }}</span>
                </span>
                @if (selectedKey() === o.orgKey) { <span aria-label="当前选中">✓</span> }
                @if (o.orgKey === store.me().defaultOrgKey) { <scr-badge text="默认" kind="outline" /> }
              </button>
            }
          </div>
        }
      </div>

      @if (selected(); as org) {
        <div class="row" style="justify-content:center;gap:var(--scr-space-2);margin-top:var(--scr-space-4)">
          <scr-badge [text]="'默认空间 · ' + (org.defaultSpaceName || '—')" kind="outline" />
        </div>
      }

      <button type="button" class="btn btn--primary btn--block btn--lg mt-6" (click)="enter()">立即进入</button>
      <div class="progress-note mt-6">
        10 秒无操作将自动进入上方选中的组织；倒计时会随你的选择重置。
        组织邀请请在进入后于「组织列表」中查看与处理。
      </div>
    </div></div>
  `,
})
export class WelcomePage implements OnDestroy {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly store = inject(AppStore);
  readonly auth = inject(AuthState);

  // TODO(api)：组织列表改由 GET /me/orgs 拉取（CursorPage<Org>），替换 Store 种子。
  readonly orgs = this.store.orgs;
  readonly pickerOpen = signal(false);
  readonly countdown = signal(10);
  /** 未选择时自动赋值默认组织（me.defaultOrgKey），没有则取第一个。 */
  readonly selectedKey = signal(
    this.store.me().defaultOrgKey ||
    this.store.orgs()[0]?.orgKey ||
    '',
  );

  readonly selected = computed(() =>
    this.orgs().find((o) => o.orgKey === this.selectedKey()) ?? null,
  );

  private timer: ReturnType<typeof setInterval> | null = null;
  private destroyed = false;

  constructor() {
    // 10 秒无操作自动进入当前选中组织；任何手动选择都会重置倒计时。
    this.startCountdown();
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.stopCountdown();
    });
  }

  private startCountdown(): void {
    this.stopCountdown();
    this.countdown.set(10);
    this.timer = setInterval(() => {
      if (this.destroyed) return;
      const next = this.countdown() - 1;
      if (next <= 0) {
        this.enter();
      } else {
        this.countdown.set(next);
      }
    }, 1000);
  }

  private stopCountdown(): void {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  pick(orgKey: string): void {
    this.selectedKey.set(orgKey);
    this.pickerOpen.set(false);
    this.startCountdown(); // 手动选择后重置 10s 倒计时
  }

  /** 进入组织：解锁主菜单门禁并落到该组织的默认空间。 */
  enter(): void {
    if (this.destroyed) return;
    this.stopCountdown();
    const org = this.selected();
    if (!org) return;
    this.auth.setOrgEntered(true);
    this.router.navigateByUrl(`/o/${org.orgKey}/spaces/${org.defaultSpaceKey ?? 'everyone'}`, { replaceUrl: true });
  }

  ngOnDestroy(): void {
    this.stopCountdown();
  }
}

/* ------------------------------------------------------------ #5 接受邀请 */
@Component({
  selector: 'scr-auth-accept-invite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BannerComponent, PageComponent, StateViewComponent],
  template: `
    <scr-page>
      @if (inv(); as invitation) {
        <div class="form-narrow"><div class="form-card">
          <h1>接受邀请</h1><p class="form-card__sub">你被邀请加入「{{ invitation.org }}」。</p>
          <div class="field">
            <label>受邀邮箱</label>
            <input class="input" [value]="store.me().email" aria-label="受邀邮箱">
            <span class="hint">受邀邮箱需与邀请时填写的一致</span>
          </div>
          <div class="field">
            <label>邀请人</label>
            <input class="input" [value]="invitation.from" aria-label="邀请人">
          </div>
          <div class="field">
            <label>有效期至</label>
            <input class="input" [value]="invitation.expires" aria-label="有效期">
          </div>
          <scr-banner kind="info">重复接受同一邀请会幂等成功，不会再次发送通知。</scr-banner>
          <button type="button" class="btn btn--primary" [disabled]="accepting()" (click)="accept()">接受邀请</button>
          <button type="button" class="btn" (click)="decline()">拒绝</button>
        </div></div>
      } @else {
        <scr-state kind="empty" art="✉" title="没有待处理的邀请" message="当前没有组织邀请，或邀请已过期。" />
      }
    </scr-page>
  `,
})
export class AcceptInvitePage {
  private readonly router = inject(Router);
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  readonly inv = computed(() => this.store.invitations()[0]);
  readonly accepting = signal(false);

  async accept(): Promise<void> {
    const invitation = this.inv();
    if (!invitation || this.accepting()) return;
    this.accepting.set(true);
    try {
      await this.store.acceptInvitation(invitation.id);
      // 成功的判定：store.acceptInvitation 内部成功时会把该邀请移出列表（幂等亦然）。
      if (!this.store.invitations().some((i) => i.id === invitation.id)) {
        this.router.navigateByUrl('/orgs');
      }
    } finally {
      this.accepting.set(false);
    }
  }

  decline(): void {
    this.ui.toast('原型演示：拒绝');
  }
}

/* ---------------------------------------------------------- #6 找回密码 */
@Component({
  selector: 'scr-auth-forgot-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="form-narrow"><div class="form-card">
      <h1>找回密码</h1><p class="form-card__sub">输入注册邮箱，我们会发送重置链接。链接 30 分钟内有效且只能使用一次。</p>
      <div class="field">
        <label>邮箱</label>
        <input class="input" type="email" placeholder="name@example.com" aria-label="邮箱">
      </div>
      <button type="button" class="btn btn--primary btn--block btn--lg" (click)="send()">发送重置链接</button>
      <p class="subtle mt-6" style="font-size:var(--scr-text-sm)"><a [routerLink]="['/auth/login']">返回登录</a></p>
    </div></div>
  `,
})
export class ForgotPasswordPage {
  private readonly ui = inject(UiState);

  send(): void {
    this.ui.toast('原型演示：发送重置链接');
  }
}

/* ---------------------------------------------------------- #7 重置密码 */
@Component({
  selector: 'scr-auth-reset-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="form-narrow"><div class="form-card">
      <h1>重置密码</h1><p class="form-card__sub">重置令牌 30 分钟内有效，且只能使用一次。</p>
      <div class="field">
        <label>新密码</label>
        <input class="input" type="password" aria-label="新密码" [value]="pwd1()" (input)="pwd1.set($any($event.target).value)">
      </div>
      <div class="field">
        <label>确认新密码</label>
        <input class="input" type="password" aria-label="确认新密码"
          [class.is-invalid]="mismatch()" [value]="pwd2()" (input)="pwd2.set($any($event.target).value)">
        <span class="error"><span [hidden]="!mismatch()">两次输入的密码不一致</span></span>
      </div>
      <button type="button" class="btn btn--primary btn--block btn--lg" (click)="reset()">重置密码</button>
      <p class="subtle mt-6" style="font-size:var(--scr-text-sm)"><a [routerLink]="['/auth/login']">返回登录</a></p>
    </div></div>
  `,
})
export class ResetPasswordPage {
  private readonly ui = inject(UiState);
  private readonly router = inject(Router);

  readonly pwd1 = signal('');
  readonly pwd2 = signal('');
  readonly mismatch = signal(false);

  reset(): void {
    if (this.pwd1().length < 8) {
      this.ui.toast('密码至少 8 位', 'error');
      return;
    }
    if (this.pwd1() !== this.pwd2()) {
      this.mismatch.set(true);
      return;
    }
    this.mismatch.set(false);
    this.ui.toast('密码已重置，请使用新密码登录', 'success');
    this.router.navigateByUrl('/auth/login');
  }
}

/* ------------------------------------------------------ #8 浏览器不支持 */
@Component({
  selector: 'scr-auth-unsupported-browser',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BannerComponent],
  template: `
    <div class="form-narrow"><div class="form-card">
      <h1>浏览器不支持</h1><p class="form-card__sub">Scrinalis 需要现代浏览器。请使用下列浏览器的当前版本。</p>
      <ul class="subtle"><li>Chrome 最近 2 个版本</li><li>Edge 最近 2 个版本</li><li>Firefox 最近 2 个版本</li><li>Safari 最近 2 个版本</li></ul>
      <scr-banner kind="warning">完整功能需要屏幕宽度不小于 1024px。</scr-banner>
    </div></div>
  `,
})
export class UnsupportedBrowserPage {}

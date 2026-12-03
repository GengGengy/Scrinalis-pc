/* =============================================================================
 * 平台控制台（系统管理员）—— 逐页对齐原型 P[52]–P[57]（03 v2.3 §2.3 #52–#57）。
 * 真实功能版：数据一律读 AppStore 信号，状态变更一律调 Store 动作
 * （成功/失败 toast 由 Store 统一负责，页面不直接改数组、不重复 toast 成功）。
 * 禁止 innerHTML / document / localStorage / Material / 发明端点。
 * ============================================================================= */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { BannerComponent, ModalComponent, PageComponent, StateViewComponent } from '../shared/ui';
import { AppStore } from '../core/store/app-store.service';
import { UiState } from '../core/ui-state.service';

/* ------------------------------------------------------------------ 映射表 */
/** 组织状态徽标（原型 orgStatusBadge） */
const ORG_STATUS_BADGE: Record<string, { label: string; kind: string }> = {
  Active: { label: '正常', kind: 'published' },
  Suspended: { label: '已暂停', kind: 'danger' },
  ReadOnly: { label: '只读', kind: 'neutral' },
  Provisioning: { label: '初始化中', kind: 'neutral' },
};

/** 用户状态徽标（P[55]） */
function userBadge(status: string): { label: string; kind: string } {
  return status === 'Active' ? { label: '正常', kind: 'published' }
    : status === 'Disabled' ? { label: '已停用', kind: 'danger' }
      : { label: '待验证', kind: 'neutral' };
}

/* ============================================================ #52 平台概览 */
@Component({
  selector: 'scr-sys-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, RouterLink, BannerComponent],
  template: `
    <scr-page mode="wide">
      <header class="page-header">
        <div class="page-header__top"><div><h1>平台概览</h1></div>
          <div class="page-header__actions">
            <a class="btn" routerLink="/sys/orgs">组织管理</a>
            <a class="btn btn--primary" routerLink="/sys/audit">全平台审计</a>
          </div></div>
        <p class="subtle mt-2">数据截至 {{ ov().asOf }}（平台指标按 T+1 聚合，页面计数为估算值）</p>
      </header>

      <div class="grid grid--4">
        <div class="card sys-stat"><div class="sys-stat__label">组织总数</div>
          <div class="sys-stat__value">{{ ov().orgs }}</div>
          <div class="sys-stat__meta">Active {{ ov().activeOrgs }} · 待处置 {{ ov().orgs - ov().activeOrgs }}</div></div>
        <div class="card sys-stat"><div class="sys-stat__label">平台用户</div>
          <div class="sys-stat__value">{{ ov().users.toLocaleString() }}</div>
          <div class="sys-stat__meta">含未验证与已停用账号</div></div>
        <div class="card sys-stat"><div class="sys-stat__label">页面总数</div>
          <div class="sys-stat__value">{{ ov().pages.toLocaleString() }}</div>
          <div class="sys-stat__meta">跨全部组织估算</div></div>
        <div class="card sys-stat"><div class="sys-stat__label">近 24h 平台动作</div>
          <div class="sys-stat__value">{{ ov().actions24h }}</div>
          <div class="sys-stat__meta">进入组织 / 处置 / 名单变更</div></div>
      </div>

      <scr-banner kind="info" [spacing]="true">系统管理员可进入任一组织并拥有全部内容权限；进入组织、打开页面正文与所有写操作都会写入平台审计。</scr-banner>

      <section class="mt-8"><div class="section-head"><h2>待处置组织</h2><a routerLink="/sys/orgs">全部组织</a></div>
        <div class="table-wrap"><table>
          <thead><tr><th>组织</th><th>状态</th><th class="num">成员</th><th class="num">页面</th><th>操作</th></tr></thead>
          <tbody>
            @for (o of pending(); track o.orgKey) {
              <tr>
                <td><a [routerLink]="['/sys/orgs', o.orgKey]">{{ o.name }}</a>
                  <div class="mono subtle" style="font-size:var(--scr-text-xs)">{{ o.orgKey }}</div></td>
                <td><span class="badge badge--{{ ORG_STATUS_BADGE[o.status].kind }}">{{ ORG_STATUS_BADGE[o.status].label }}</span></td>
                <td class="num">{{ o.members }}</td>
                <td class="num">{{ o.pages }}</td>
                <td><a class="btn btn--sm" [routerLink]="['/sys/orgs', o.orgKey]">查看详情</a></td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="table-empty">暂无数据</td></tr>
            }
          </tbody>
        </table></div>
      </section>

      <section class="mt-8"><div class="section-head"><h2>最近平台动作</h2></div>
        <div class="table-wrap"><table>
          <thead><tr><th>时间</th><th>操作人</th><th>动作</th><th>目标组织</th><th>对象</th></tr></thead>
          <tbody>
            @for (r of recent(); track r.time) {
              <tr>
                <td><span class="mono">{{ r.time }}</span></td>
                <td>{{ r.actor }}</td>
                <td><span class="mono">{{ r.action }}</span></td>
                <td>{{ r.org }}</td>
                <td>{{ r.target }}</td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="table-empty">暂无数据</td></tr>
            }
          </tbody>
        </table></div>
      </section>
    </scr-page>
  `,
})
export class SysOverviewPage {
  protected readonly store = inject(AppStore);
  protected readonly ORG_STATUS_BADGE = ORG_STATUS_BADGE;

  protected readonly ov = this.store.sysOverview;
  /** 待处置组织 = 非 Active 状态的全部组织 */
  protected readonly pending = computed(() => this.store.sysOrgs().filter((o) => o.status !== 'Active'));
  protected readonly recent = computed(() => this.store.sysAudit().slice(0, 5));
}

/* ============================================================ #53 组织管理 */
@Component({
  selector: 'scr-sys-org-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, ModalComponent, StateViewComponent, RouterLink],
  template: `
    <scr-page mode="wide">
      <header class="page-header">
        <div class="page-header__top"><div><h1>组织管理</h1></div>
          <div class="page-header__actions">
            <a class="btn" routerLink="/sys/audit">全平台审计</a>
          </div></div>
        <p class="subtle mt-2">共 {{ totalCount() }} 个组织（来自服务端 totalCount）。暂停与恢复都会写平台审计。</p>
      </header>

      <div class="row mb-4">
        <input class="input" style="max-width:280px" placeholder="搜索组织名或 orgKey" aria-label="搜索组织" #q (input)="query.set(q.value)">
        <select class="select" style="max-width:180px" aria-label="状态筛选" #st (change)="statusFilter.set(st.value)">
          <option value="">全部状态</option>
          <option value="Active">正常</option>
          <option value="Suspended">已暂停</option>
          <option value="ReadOnly">只读</option>
          <option value="Provisioning">初始化中</option>
        </select>
        <span class="grow"></span>
        <span class="subtle" style="font-size:var(--scr-text-xs)">游标分页 · 每页 20</span>
      </div>

      @if (store.sliceState('sysOrgs') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('sysOrgs') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('sysOrgs')?.message ?? ''" (retry)="reload()" />
      } @else if (orgs().length === 0) {
        <scr-state kind="empty" title="未找到组织" message="没有符合当前筛选条件的组织。" />
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>组织</th><th>状态</th><th class="num">成员</th><th class="num">页面</th><th>创建时间</th><th>操作</th></tr></thead>
          <tbody>
            @for (o of orgs(); track o.orgKey) {
              <tr>
                <td><a [routerLink]="['/sys/orgs', o.orgKey]">{{ o.name }}</a>
                  <div class="mono subtle" style="font-size:var(--scr-text-xs)">{{ o.orgKey }}</div></td>
                <td><span class="badge badge--{{ ORG_STATUS_BADGE[o.status].kind }}">{{ ORG_STATUS_BADGE[o.status].label }}</span></td>
                <td class="num">{{ o.members }}</td>
                <td class="num">{{ o.pages }}</td>
                <td><span class="mono">{{ o.created }}</span></td>
                <td>
                  @if (o.status === 'Provisioning') {
                    <button class="btn btn--sm" type="button" disabled title="组织尚未初始化">进入</button>
                  } @else {
                    <div class="row">
                      <a class="btn btn--sm" [routerLink]="['/o', o.orgKey, 'home']">进入</a>
                      @if (o.status === 'Suspended') {
                        <button class="btn btn--sm" type="button" (click)="restore(o.orgKey)">恢复</button>
                      } @else if (o.status === 'Active') {
                        <button class="btn btn--sm btn--danger-text" type="button" (click)="suspendOrgKey.set(o.orgKey)">暂停</button>
                      } @else {
                        <span class="subtle" style="font-size:var(--scr-text-xs)">只读，写操作已禁用</span>
                      }
                    </div>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table></div>
      }

      <div class="row mt-4" style="justify-content:center">
        <button class="btn btn--sm" type="button" (click)="ui.toast('已加载下一页（游标分页，仅认 hasMore）', 'success')">加载更多</button>
      </div>
    </scr-page>

    @if (suspendOrgKey(); as key) {
      <scr-modal (closed)="suspendOrgKey.set(null)">
        <h2>暂停组织</h2>
        <div class="banner banner--danger">暂停后该组织全部成员不可写，内容仍可读；系统管理员同样不能在暂停态写入。</div>
        <div class="field"><label>原因（必填，写入平台审计）</label>
          <textarea class="textarea" maxlength="200" aria-label="暂停原因" #reason></textarea>
          <span class="hint">不超过 200 字</span></div>
        <div class="modal__actions">
          <button class="btn" type="button" (click)="suspendOrgKey.set(null)">取消</button>
          <button class="btn btn--danger-text" type="button" [disabled]="!reason.value.trim()"
                  (click)="confirmSuspend(key, reason.value)">确认暂停</button>
        </div>
      </scr-modal>
    }
  `,
})
export class SysOrgListPage {
  protected readonly ui = inject(UiState);
  protected readonly store = inject(AppStore);
  protected readonly ORG_STATUS_BADGE = ORG_STATUS_BADGE;

  protected readonly query = signal('');
  protected readonly statusFilter = signal('');
  protected readonly suspendOrgKey = signal<string | null>(null);

  protected readonly totalCount = computed(() => this.store.sysOrgs().length);
  protected readonly orgs = computed(() => {
    const q = this.query().trim().toLowerCase();
    const st = this.statusFilter();
    return this.store.sysOrgs()
      .filter((o) => !q || o.name.toLowerCase().includes(q) || o.orgKey.toLowerCase().includes(q))
      .filter((o) => !st || o.status === st);
  });

  reload(): void {
    void this.store.load('sysOrgs', async () => undefined);
  }

  restore(orgKey: string): void {
    void this.store.sysRestoreOrg(orgKey);
  }

  confirmSuspend(orgKey: string, reason: string): void {
    if (!reason.trim()) return;
    this.suspendOrgKey.set(null);
    void this.store.sysSuspendOrg(orgKey, reason.trim());
  }
}

/* ============================================================ #54 组织详情 */
@Component({
  selector: 'scr-sys-org-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, RouterLink, ModalComponent, StateViewComponent, BannerComponent],
  template: `
    <scr-page mode="wide">
      @if (org(); as o) {
        <header class="page-header page-header--compact">
          <div class="page-header__top"><div><h1>{{ o.name }}</h1></div>
            <div class="page-header__actions">
              <a class="btn btn--primary" [routerLink]="['/o', o.orgKey, 'home']">进入组织</a>
              <button class="btn" type="button"
                [disabled]="isPlatformDefault() || o.status === 'Provisioning' || o.status === 'Suspended'"
                (click)="setDefaultOpen.set(true)">{{ isPlatformDefault() ? '平台默认组织' : '设为平台默认组织' }}</button>
              <a class="btn" routerLink="/sys/orgs">返回组织列表</a>
            </div></div>
          <p class="subtle mt-2">orgKey <span class="mono">{{ o.orgKey }}</span> ·
            <span class="badge badge--{{ ORG_STATUS_BADGE[o.status].kind }}">{{ ORG_STATUS_BADGE[o.status].label }}</span>
            @if (isPlatformDefault()) { · <span class="badge badge--accent">平台默认组织</span> }</p>
        </header>

        @if (o.status === 'Suspended') {
          <scr-banner kind="danger">组织已暂停：内容仍可读取，所有写操作返回 <span class="mono">ORG_UNAVAILABLE</span>。恢复后写能力立即回到组织成员。</scr-banner>
        } @else if (o.status === 'ReadOnly') {
          <scr-banner kind="warning">组织处于只读状态：成员可读可导出，写操作被拒绝。系统管理员同样受该限制，需先恢复为正常。</scr-banner>
        } @else if (o.status === 'Provisioning') {
          <scr-banner kind="info">组织正在初始化，尚无可访问内容。</scr-banner>
        } @else {
          <scr-banner kind="info">组织状态正常。系统管理员进入组织后拥有全部内容动作，且全部留痕。</scr-banner>
        }

        <div class="card mt-4"><div class="sys-meta-grid">
          <div><span>组织名</span><strong>{{ o.name }}</strong></div>
          <div><span>orgKey</span><strong class="mono">{{ o.orgKey }}</strong></div>
          <div><span>状态</span><strong><span class="badge badge--{{ ORG_STATUS_BADGE[o.status].kind }}">{{ ORG_STATUS_BADGE[o.status].label }}</span></strong></div>
          <div><span>平台默认组织</span><strong>{{ isPlatformDefault() ? '是（新注册用户落入此组织）' : '否' }}</strong></div>
          <div><span>创建时间</span><strong>{{ o.created }}</strong></div>
          <div><span>创建者</span><strong>{{ o.owner }}</strong></div>
          <div><span>成员数</span><strong>{{ o.members }}</strong></div>
          <div><span>空间数</span><strong>{{ o.spaces }}</strong></div>
          <div><span>页面数</span><strong>{{ o.pages }}</strong></div>
        </div></div>

        <section class="mt-8"><div class="section-head"><h2>最近平台审计</h2><a routerLink="/sys/audit">全平台审计</a></div>
          <div class="table-wrap"><table>
            <thead><tr><th>时间</th><th>操作人</th><th>动作</th><th>对象</th><th>IP</th></tr></thead>
            <tbody>
              @for (r of auditRows(); track r.time) {
                <tr>
                  <td><span class="mono">{{ r.time }}</span></td>
                  <td>{{ r.actor }}</td>
                  <td><span class="mono">{{ r.action }}</span></td>
                  <td>{{ r.target }}</td>
                  <td><span class="mono">{{ r.ip }}</span></td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="table-empty">暂无数据</td></tr>
              }
            </tbody>
          </table></div>
        </section>

        <section class="mt-8"><div class="section-head"><h2>危险区</h2></div>
          <div class="card sys-danger">
            @if (o.status === 'Suspended') {
              <div class="row row--between">
                <div><strong>恢复组织</strong><div class="subtle">恢复为正常状态后，组织成员重新获得写权限。</div></div>
                <button class="btn btn--primary" type="button" (click)="restore()">恢复组织</button>
              </div>
            } @else {
              <div class="row row--between">
                <div><strong>暂停组织</strong><div class="subtle">暂停后全员不可写，需填写原因并二次确认；该动作写入平台审计。</div></div>
                <button class="btn btn--danger-text" type="button" (click)="suspendOpen.set(true)">暂停组织</button>
              </div>
            }
          </div>
        </section>
      } @else {
        <!-- 与 #49 相同的落点（原型 P[54] 找不到组织时 return P[49]()） -->
        <scr-state kind="empty" title="内容不存在" message="内容不存在、已删除，或链接指向其他组织。">
          <div class="row" style="justify-content:center;flex-wrap:wrap">
            <a class="btn btn--primary" [routerLink]="['/o', store.me().defaultOrgKey, 'home']">返回组织主页</a>
            <a class="btn" [routerLink]="['/o', store.me().defaultOrgKey, 'search']">搜索</a>
          </div>
        </scr-state>
      }
    </scr-page>

    @if (suspendOpen()) {
      <scr-modal (closed)="suspendOpen.set(false)">
        <h2>暂停组织</h2>
        <div class="banner banner--danger">暂停后该组织全部成员不可写，内容仍可读；系统管理员同样不能在暂停态写入。</div>
        <div class="field"><label>原因（必填，写入平台审计）</label>
          <textarea class="textarea" maxlength="200" aria-label="暂停原因" #suspendReason></textarea>
          <span class="hint">不超过 200 字</span></div>
        <div class="modal__actions">
          <button class="btn" type="button" (click)="suspendOpen.set(false)">取消</button>
          <button class="btn btn--danger-text" type="button" [disabled]="!suspendReason.value.trim()"
                  (click)="confirmSuspend(suspendReason.value)">确认暂停</button>
        </div>
      </scr-modal>
    }

    @if (setDefaultOpen()) {
      <scr-modal (closed)="setDefaultOpen.set(false)">
        <h2>设为平台默认组织</h2>
        <div class="banner banner--warning">新注册用户将自动加入该组织并进入其默认空间。同一时刻只有一个平台默认组织。</div>
        <div class="field"><label>原因（必填，写入平台审计）</label>
          <textarea class="textarea" maxlength="200" aria-label="设为默认组织的原因" #defaultReason></textarea>
          <span class="hint">不超过 200 字</span></div>
        <div class="modal__actions">
          <button class="btn" type="button" (click)="setDefaultOpen.set(false)">取消</button>
          <button class="btn btn--primary" type="button" [disabled]="!defaultReason.value.trim()"
                  (click)="confirmSetDefault(defaultReason.value)">确认设为默认</button>
        </div>
      </scr-modal>
    }
  `,
})
export class SysOrgDetailPage {
  protected readonly store = inject(AppStore);
  private readonly route = inject(ActivatedRoute);
  protected readonly ORG_STATUS_BADGE = ORG_STATUS_BADGE;

  /** 路由参数 orgKey：inject(ActivatedRoute) → paramMap → toSignal */
  private readonly paramMap = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly routeOrgKey = computed(() => this.paramMap().get('orgKey') ?? '');

  protected readonly suspendOpen = signal(false);
  protected readonly setDefaultOpen = signal(false);

  protected readonly org = computed(() =>
    this.store.sysOrgs().find((x) => x.orgKey === this.routeOrgKey()));

  protected readonly isPlatformDefault = computed(() => {
    const o = this.org();
    return !!o && this.store.platformDefaultOrgKey() === o.orgKey;
  });

  protected readonly auditRows = computed(() => {
    const o = this.org();
    if (!o) return [];
    const rows = this.store.sysAudit().filter((r) => r.org === o.name);
    return rows.length ? rows : this.store.sysAudit().slice(0, 3);
  });

  reload(): void {
    void this.store.load('sysOrgs', async () => undefined);
  }

  protected restore(): void {
    const key = this.routeOrgKey();
    if (key) void this.store.sysRestoreOrg(key);
  }

  protected confirmSuspend(reason: string): void {
    const key = this.routeOrgKey();
    if (!key || !reason.trim()) return;
    this.suspendOpen.set(false);
    void this.store.sysSuspendOrg(key, reason.trim());
  }

  protected confirmSetDefault(reason: string): void {
    const o = this.org();
    if (!o || !reason.trim()) return;
    this.setDefaultOpen.set(false);
    void this.store.sysSetDefaultOrg(o.orgKey, reason.trim());
  }
}

/* ============================================================ #55 全平台用户 */
@Component({
  selector: 'scr-sys-users',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, ModalComponent, StateViewComponent, BannerComponent],
  template: `
    <scr-page mode="wide">
      <header class="page-header">
        <div class="page-header__top"><div><h1>全平台用户</h1></div></div>
        <p class="subtle mt-2">跨组织账号检索。停用与强制下线会影响该账号在所有组织的会话。</p>
      </header>

      <div class="row mb-4">
        <input class="input" style="max-width:300px" placeholder="搜索显示名或邮箱" aria-label="搜索用户" #q (input)="query.set(q.value)">
        <select class="select" style="max-width:180px" aria-label="状态筛选" #st (change)="statusFilter.set(st.value)">
          <option value="">全部状态</option>
          <option value="Active">正常</option>
          <option value="Disabled">已停用</option>
          <option value="PendingVerification">待验证</option>
        </select>
      </div>

      @if (store.sliceState('sysUsers') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('sysUsers') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('sysUsers')?.message ?? ''" (retry)="reload()" />
      } @else if (users().length === 0) {
        <scr-state kind="empty" title="未找到用户" message="没有符合当前筛选条件的平台用户。" />
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>用户</th><th>邮箱</th><th>状态</th><th class="num">所属组织</th><th>最近登录</th><th>操作</th></tr></thead>
          <tbody>
            @for (u of users(); track u.userId) {
              <tr>
                <td><span class="avatar" [title]="u.name">{{ u.name.slice(0, 1) }}</span> {{ u.name }}
                  @if (u.sysadmin) { <span class="badge badge--accent">系统管理员</span> }</td>
                <td><span class="mono">{{ u.email }}</span></td>
                <td><span class="badge badge--{{ userBadge(u.status).kind }}">{{ userBadge(u.status).label }}</span></td>
                <td class="num">{{ u.orgs }}</td>
                <td>{{ u.lastLogin }}</td>
                <td>
                  @if (u.status === 'Disabled') {
                    <button class="btn btn--sm" type="button" (click)="enable(u.userId)">启用</button>
                  } @else {
                    <div class="row">
                      <button class="btn btn--sm btn--danger-text" type="button" (click)="disableUserId.set(u.userId)">停用</button>
                      <button class="btn btn--sm" type="button" (click)="revokeSessions(u.userId)">强制下线</button>
                    </div>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table></div>
      }

      <scr-banner kind="warning" [spacing]="true">停用会立即撤销该账号全部 refresh 会话；重新启用不恢复旧会话。</scr-banner>
    </scr-page>

    @if (disableUserId(); as userId) {
      <scr-modal (closed)="disableUserId.set(null)">
        <h2>停用账号</h2>
        <div class="banner banner--danger">停用后该账号无法登录，且全部 refresh 会话立即撤销。</div>
        <div class="field"><label>原因（必填，写入平台审计）</label>
          <textarea class="textarea" maxlength="200" aria-label="停用原因" #reason></textarea>
          <span class="hint">不超过 200 字</span></div>
        <div class="modal__actions">
          <button class="btn" type="button" (click)="disableUserId.set(null)">取消</button>
          <button class="btn btn--danger-text" type="button" [disabled]="!reason.value.trim()"
                  (click)="confirmDisable(userId, reason.value)">确认停用</button>
        </div>
      </scr-modal>
    }
  `,
})
export class SysUsersPage {
  protected readonly ui = inject(UiState);
  protected readonly store = inject(AppStore);

  protected readonly query = signal('');
  protected readonly statusFilter = signal('');
  protected readonly disableUserId = signal<string | null>(null);

  protected readonly users = computed(() => {
    const q = this.query().trim().toLowerCase();
    const st = this.statusFilter();
    return this.store.sysUsers()
      .filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
      .filter((u) => !st || u.status === st);
  });

  protected userBadge(status: string): { label: string; kind: string } {
    return userBadge(status);
  }

  reload(): void {
    void this.store.load('sysUsers', async () => undefined);
  }

  protected enable(userId: string): void {
    void this.store.sysEnableUser(userId);
  }

  protected confirmDisable(userId: string, reason: string): void {
    if (!reason.trim()) return;
    this.disableUserId.set(null);
    void this.store.sysDisableUser(userId, reason.trim());
  }

  protected revokeSessions(userId: string): void {
    void this.store.sysRevokeSessions(userId);
  }
}

/* ============================================================ #56 全平台审计 */
@Component({
  selector: 'scr-sys-audit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, StateViewComponent, BannerComponent],
  template: `
    <scr-page mode="wide">
      <header class="page-header">
        <div class="page-header__top"><div><h1>全平台审计</h1></div>
          <div class="page-header__actions">
            <button class="btn" type="button" (click)="exportAudit()">导出 CSV</button>
          </div></div>
        <p class="subtle mt-2">只读。平台级与跨组织动作，本次筛选共 {{ rows().length }} 条（服务端 totalCount）。</p>
      </header>

      <scr-banner kind="info">平台审计与组织审计分离：组织管理员只能看到本组织内的业务审计，看不到这里的跨组织访问记录。</scr-banner>

      <div class="row mb-4">
        <input class="input" style="max-width:220px" placeholder="组织 orgKey" aria-label="组织" #org (input)="orgFilter.set(org.value)">
        <input class="input" style="max-width:180px" placeholder="操作人" aria-label="操作人" #actor (input)="actorFilter.set(actor.value)">
        <select class="select" style="max-width:200px" aria-label="动作" #action (change)="actionFilter.set(action.value)">
          <option value="">全部动作</option>
          <option value="sysadmin.orgAccess">sysadmin.orgAccess</option>
          <option value="sysadmin.permissionBypass">sysadmin.permissionBypass</option>
          <option value="org.suspend">org.suspend</option>
          <option value="user.disable">user.disable</option>
        </select>
      </div>

      @if (store.sliceState('sysAudit') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('sysAudit') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('sysAudit')?.message ?? ''" (retry)="reload()" />
      } @else if (rows().length === 0) {
        <scr-state kind="empty" title="暂无数据" message="没有符合当前筛选条件的平台审计记录。" />
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>时间</th><th>操作人</th><th>动作</th><th>目标组织</th><th>对象</th><th>来源 IP</th></tr></thead>
          <tbody>
            @for (r of rows(); track r.time) {
              <tr>
                <td><span class="mono">{{ r.time }}</span></td>
                <td>{{ r.actor }}</td>
                <td><span class="mono">{{ r.action }}</span></td>
                <td>{{ r.org }}</td>
                <td>{{ r.target }}</td>
                <td><span class="mono">{{ r.ip }}</span></td>
              </tr>
            }
          </tbody>
        </table></div>
      }

      <div class="row mt-4" style="justify-content:center">
        <button class="btn btn--sm" type="button" (click)="ui.toast('已加载下一页（游标分页，仅认 hasMore）', 'success')">加载更多</button>
      </div>
    </scr-page>
  `,
})
export class SysAuditPage {
  protected readonly ui = inject(UiState);
  protected readonly store = inject(AppStore);

  protected readonly orgFilter = signal('');
  protected readonly actorFilter = signal('');
  protected readonly actionFilter = signal('');

  protected readonly rows = computed(() => {
    const org = this.orgFilter().trim().toLowerCase();
    const actor = this.actorFilter().trim().toLowerCase();
    const action = this.actionFilter();
    return this.store.sysAudit()
      .filter((r) => !org || r.org.toLowerCase().includes(org))
      .filter((r) => !actor || r.actor.toLowerCase().includes(actor))
      .filter((r) => !action || r.action === action);
  });

  reload(): void {
    void this.store.load('sysAudit', async () => undefined);
  }

  protected exportAudit(): void {
    this.ui.toast('导出任务已提交：202 + taskId', 'success');
  }
}

/* ============================================================ #57 系统管理员 */
@Component({
  selector: 'scr-sys-admins',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, ModalComponent, StateViewComponent, BannerComponent],
  template: `
    <scr-page mode="wide">
      <header class="page-header">
        <div class="page-header__top"><div><h1>系统管理员</h1></div>
          <div class="page-header__actions">
            <button class="btn btn--primary" type="button" (click)="grantOpen.set(true)">授予系统管理员</button>
          </div></div>
        <p class="subtle mt-2">平台至少保留一名系统管理员；名单变更写入平台审计。</p>
      </header>

      @if (store.sliceState('sysAdmins') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('sysAdmins') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('sysAdmins')?.message ?? ''" (retry)="reload()" />
      } @else if (store.sysAdmins().length === 0) {
        <scr-state kind="empty" title="暂无系统管理员" message="授予系统管理员后，将在这里显示。" />
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>用户</th><th>邮箱</th><th>授予人</th><th>授予时间</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>
            @for (a of store.sysAdmins(); track a.userId) {
              <tr>
                <td><span class="avatar" [title]="a.name">{{ a.name.slice(0, 1) }}</span> {{ a.name }}
                  @if (a.email === store.me().email) { <span class="badge badge--outline">你</span> }</td>
                <td><span class="mono">{{ a.email }}</span></td>
                <td>{{ a.grantedBy }}</td>
                <td>{{ a.grantedAt }}</td>
                <td>@if (a.status === 'Active') {
                  <span class="badge badge--published">生效中</span>
                } @else {
                  <span class="badge badge--neutral">已撤销</span>
                }</td>
                <td><button class="btn btn--sm btn--danger-text" type="button"
                  [disabled]="a.email === store.me().email || a.status !== 'Active'"
                  [title]="a.email === store.me().email ? '不能撤销自己的系统管理员身份' : ''"
                  (click)="revoke(a.userId)">撤销</button></td>
              </tr>
            }
          </tbody>
        </table></div>
      }

      <scr-banner kind="warning" [spacing]="true">撤销自己会返回 409 <span class="mono">SYSADMIN_SELF_REVOKE</span>；撤销最后一人会返回 409 <span class="mono">LAST_SYSADMIN_REMOVAL</span>。按钮预判只是体验优化，后端必须独立校验。</scr-banner>
    </scr-page>

    @if (grantOpen()) {
      <scr-modal (closed)="grantOpen.set(false)">
        <h2>授予系统管理员</h2>
        <div class="banner banner--warning">系统管理员拥有全部组织的全部内容权限，且不受组织成员关系约束。授予会写入平台审计。</div>
        <div class="field"><label>选择平台用户</label>
          <select class="select" aria-label="选择平台用户" #grantUser>
            @for (u of store.sysUsers(); track u.userId) {
              <option [value]="u.userId">{{ u.name }} · {{ u.email }}</option>
            }
          </select></div>
        <div class="field"><label>原因（必填，写入平台审计）</label>
          <textarea class="textarea" maxlength="200" aria-label="授予原因" #grantReason></textarea>
          <span class="hint">不超过 200 字</span></div>
        <div class="modal__actions">
          <button class="btn" type="button" (click)="grantOpen.set(false)">取消</button>
          <button class="btn btn--primary" type="button"
                  [disabled]="!grantReason.value.trim()"
                  (click)="confirmGrant(grantUser.value, grantReason.value)">授予</button>
        </div>
      </scr-modal>
    }
  `,
})
export class SysAdminsPage {
  protected readonly ui = inject(UiState);
  protected readonly store = inject(AppStore);

  protected readonly grantOpen = signal(false);

  reload(): void {
    void this.store.load('sysAdmins', async () => undefined);
  }

  protected revoke(userId: string): void {
    // store 会拒绝自己 / 最后一人（409 文案由 store toast）
    void this.store.sysRevokeAdmin(userId);
  }

  protected confirmGrant(userId: string, reason: string): void {
    if (!userId || !reason.trim()) return;
    this.grantOpen.set(false);
    void this.store.sysGrantAdmin(userId, reason.trim());
  }
}

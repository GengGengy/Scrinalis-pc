/* =============================================================================
 * 组织级页面（#9–#12、#27–#35、#47、#51）
 * 逐页对齐原型 js/pages.js 的 P[9]/P[10]/P[11]/P[12]/P[27]–P[35]/P[47]/P[51]。
 * 数据一律读 AppStore 信号；交互调用 Store 动作（成功/失败 toast 由 Store 负责）；
 * 链接全部走 routerLink（org 上下文来自 UiState）；弹窗统一 scr-modal。
 * ============================================================================= */
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { OrgInfo, SpaceRow } from '../core/demo-data';
import { AppStore } from '../core/store/app-store.service';
import { UiState } from '../core/ui-state.service';
import {
  BadgeComponent,
  BannerComponent,
  IconComponent,
  ModalComponent,
  PageComponent,
  SnippetComponent,
  StateViewComponent,
} from '../shared/ui';

/** 空间名 → spaceKey（从 Store 的空间列表解析；找不到回落到 product） */
function spaceKeyOf(spaces: SpaceRow[], name: string): string {
  return spaces.find((s) => s.name === name)?.spaceKey ?? 'product';
}

/* ------------------------------------------------------------------ #9 组织列表与切换 */
@Component({
  selector: 'scr-org-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, BadgeComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header page-header--compact">
        <div class="page-header__top">
          <div><h1>组织列表与切换</h1></div>
          <div class="page-header__actions">
            <a class="btn btn--primary" [routerLink]="['/orgs/new']">新建组织</a>
          </div>
        </div>
        <p class="subtle mt-2">默认组织决定登录后的落点；进入其他组织不会改变它，除非你显式设为默认。</p>
      </header>
      @if (store.sliceState('orgs') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('orgs') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('orgs')?.message ?? ''" />
      } @else if (store.orgs().length === 0) {
        <scr-state kind="empty" title="还没有组织" message="创建一个组织，或接受邀请加入现有组织。" />
      } @else {
        <div class="grid grid--3">
          @for (o of store.orgs(); track o.orgKey) {
            <div class="card">
              <div class="row row--between">
                <strong>{{ o.name }}</strong>
                @if (store.me().defaultOrgKey === o.orgKey) {
                  <scr-badge text="默认组织" kind="accent" />
                } @else {
                  <scr-badge text="已加入" kind="neutral" />
                }
              </div>
              <div class="mono subtle mt-2">{{ o.orgKey }}</div>
              <div class="subtle mt-2" style="font-size:var(--scr-text-xs)">默认空间：{{ o.defaultSpaceName || '—' }}</div>
              <div class="row mt-4">
                <a [routerLink]="['/o', o.orgKey, 'home']">进入组织</a>
                @if (store.me().defaultOrgKey === o.orgKey) {
                  <span class="subtle" style="font-size:var(--scr-text-xs)">登录后默认进入</span>
                } @else {
                  <button type="button" class="btn btn--sm" (click)="setDefault(o)">设为默认组织</button>
                }
              </div>
            </div>
          }
        </div>
      }
      <section class="mt-8">
        <div class="section-head">
          <h2>我的邀请</h2>
          <a [routerLink]="['/auth/accept-invite']">接受邀请</a>
        </div>
        <div class="card">
          @if (store.sliceState('orgs') === 'loading') {
            <scr-state kind="loading" />
          } @else if (store.invitations().length === 0) {
            <scr-state kind="empty" title="暂无待处理邀请" message="收到新邀请时会显示在这里。" />
          } @else {
            @for (i of store.invitations(); track i.id) {
              <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
                <div>
                  <div>
                    <a [routerLink]="['/auth/accept-invite']">{{ i.org }}</a>
                    <scr-badge text="邀请" kind="accent" />
                  </div>
                  <div class="subtle" style="font-size:var(--scr-text-xs)">来自 {{ i.from }} · 有效期至 {{ i.expires }}</div>
                </div>
                <button type="button" class="btn btn--sm" (click)="accept(i.id)">接受</button>
              </div>
            }
          }
        </div>
      </section>
    </scr-page>
  `,
})
export class OrgListPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  setDefault(o: OrgInfo): void {
    void this.store.setDefaultOrg(o.orgKey);
  }

  accept(id: string): void {
    void this.store.acceptInvitation(id);
  }
}

/* ------------------------------------------------------------------ #10 新建组织 */
@Component({
  selector: 'scr-org-new',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, BannerComponent],
  template: `
    <scr-page>
      <header class="page-header page-header--compact">
        <div class="page-header__top">
          <div><h1>新建组织</h1></div>
        </div>
      </header>
      <div class="form-card" style="max-width:560px">
        <div class="field">
          <label>组织名称</label>
          <input class="input" type="text" placeholder="例如：Acme 研发中心" aria-label="组织名称" [value]="name()" (input)="onName($event)" />
        </div>
        <div class="field">
          <label>组织标识 orgKey</label>
          <input class="input mono" type="text" placeholder="acme-research" aria-label="组织标识" [value]="orgKey()" (input)="onKey($event)" />
          <span class="hint">小写字母、数字与连字符；创建后不可修改。</span>
        </div>
        <scr-banner kind="info">创建成功后组织进入 Provisioning 状态，需要等待初始化完成才能进入引导。</scr-banner>
        <div class="row mt-4">
          <button type="button" class="btn btn--primary" (click)="create()">创建组织</button>
          <a class="btn" [routerLink]="['/orgs']">取消</a>
        </div>
      </div>
    </scr-page>
  `,
})
export class OrgNewPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  private readonly router = inject(Router);
  readonly name = signal('');
  readonly orgKey = signal('');

  onName(e: Event): void {
    this.name.set((e.target as HTMLInputElement).value);
  }

  onKey(e: Event): void {
    this.orgKey.set((e.target as HTMLInputElement).value);
  }

  async create(): Promise<void> {
    const ok = await this.store.createOrg(this.name(), this.orgKey());
    if (ok) this.router.navigate(['/orgs']);
  }
}

/* ------------------------------------------------------------------ #11 组织主页（wide） */
@Component({
  selector: 'scr-org-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, BadgeComponent, IconComponent, StateViewComponent],
  template: `
    <scr-page mode="wide">
      <header class="page-header">
        <div class="page-header__top">
          <div><h1>组织主页</h1></div>
          <div class="page-header__actions">
            <a class="btn" [routerLink]="['/o', ui.orgKey(), 'onboarding']">组织初始化引导</a>
            <a class="btn btn--primary" [routerLink]="['/o', ui.orgKey(), 'spaces']">空间目录</a>
          </div>
        </div>
        <p class="subtle mt-2">{{ ui.orgName() }} · 组织标识 <span class="mono">{{ ui.orgKey() }}</span></p>
      </header>

      <section class="mt-8">
        <div class="section-head">
          <h2>置顶空间</h2>
          <a [routerLink]="['/o', ui.orgKey(), 'spaces']">查看全部空间</a>
        </div>
        @if (store.sliceState('spaces') === 'loading') {
          <scr-state kind="loading" />
        } @else if (store.sliceState('spaces') === 'error') {
          <scr-state kind="error" [message]="store.sliceError('spaces')?.message ?? ''" />
        } @else if (store.spaces().length === 0) {
          <scr-state kind="empty" title="还没有空间" message="在空间目录新建第一个空间。" />
        } @else {
          <div class="grid grid--3">
            @for (s of store.spaces().slice(0, 3); track s.spaceKey) {
              <div class="card">
                <div class="row row--between">
                  <strong>{{ s.name }}</strong>
                  @if (s.starred) { <scr-icon name="star" /> }
                </div>
                <p class="card__desc mt-2">{{ s.desc }}</p>
                <div class="subtle mt-4" style="font-size:var(--scr-text-xs)">{{ s.pages }} 个页面 · 更新于 {{ s.updated }}</div>
                <div class="mt-2"><a [routerLink]="['/o', ui.orgKey(), 'spaces', s.spaceKey]">打开空间</a></div>
              </div>
            }
          </div>
        }
      </section>

      <div class="grid grid--2">
        <section class="mt-8">
          <div class="section-head">
            <h2>最近更新</h2>
            <a [routerLink]="['/o', ui.orgKey(), 'recent']">最近访问</a>
          </div>
          @if (store.recents().length === 0) {
            <scr-state kind="empty" title="暂无最近访问" message="浏览页面后会显示在这里。" />
          } @else {
            <div class="card">
              @for (r of store.recents().slice(0, 4); track r.title) {
                <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
                  <div>
                    <div><a [routerLink]="['/o', ui.orgKey(), 'spaces', sk(r.space), 'pages', pageId]">{{ r.title }}</a></div>
                    <div class="subtle" style="font-size:var(--scr-text-xs)">{{ r.space }} · {{ r.time }}</div>
                  </div>
                </div>
              }
            </div>
          }
        </section>
        <section class="mt-8">
          <div class="section-head">
            <h2>我的草稿</h2>
            <a [routerLink]="['/o', ui.orgKey(), 'drafts']">全部草稿</a>
          </div>
          @if (store.drafts().length === 0) {
            <scr-state kind="empty" title="暂无草稿" message="开始编辑页面后会显示在这里。" />
          } @else {
            <div class="card">
              @for (d of store.drafts(); track d.title) {
                <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
                  <div>
                    <div>
                      <a [routerLink]="['/o', ui.orgKey(), 'spaces', sk(d.space), 'pages', pageId, 'edit']">{{ d.title }}</a>
                      @if (d.conflict) { <scr-badge text="冲突副本" kind="danger" /> }
                    </div>
                    <div class="subtle" style="font-size:var(--scr-text-xs)">{{ d.space }} · {{ d.time }}</div>
                  </div>
                </div>
              }
            </div>
          }
        </section>
      </div>

      <section class="mt-8">
        <div class="section-head">
          <h2>待我处理</h2>
          <a [routerLink]="['/o', ui.orgKey(), 'workbox']">打开待办队列</a>
        </div>
        <div class="card">
          <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
            <div>
              <div><a [routerLink]="['/o', ui.orgKey(), 'notifications']">发布流程规范：王敏 请求评审</a></div>
              <div class="subtle" style="font-size:var(--scr-text-xs)">评论 · 12 分钟前</div>
            </div>
          </div>
          <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
            <div>
              <div><a [routerLink]="['/o', ui.orgKey(), 'notifications']">接口约定：赵磊 请求查看</a></div>
              <div class="subtle" style="font-size:var(--scr-text-xs)">权限 · 昨天 17:20</div>
            </div>
          </div>
        </div>
      </section>

      <section class="mt-8">
        <div class="section-head">
          <h2>快捷入口</h2>
          <a [routerLink]="['/o', ui.orgKey(), 'recent']">最近访问</a>
        </div>
        <div class="card">
          <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
            <div>
              <div><a [routerLink]="['/o', ui.orgKey(), 'favorites']">查看我的收藏</a></div>
              <div class="subtle" style="font-size:var(--scr-text-xs)">空间与页面 · 共 6 项</div>
            </div>
          </div>
          <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
            <div>
              <div><a [routerLink]="['/o', ui.orgKey(), 'templates']">浏览组织模板库</a></div>
              <div class="subtle" style="font-size:var(--scr-text-xs)">系统模板 + 组织模板</div>
            </div>
          </div>
        </div>
      </section>
    </scr-page>
  `,
})
export class OrgHomePage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  get pageId(): string {
    return this.ui.pageId() ?? '';
  }

  sk(name: string): string {
    return spaceKeyOf(this.store.spaces(), name);
  }
}

/* ------------------------------------------------------------------ #12 组织初始化引导 */
@Component({
  selector: 'scr-onboarding',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, BannerComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top">
          <div><h1>组织初始化引导</h1></div>
          <div class="page-header__actions">
            <button type="button" class="btn" (click)="skip()">跳过引导</button>
          </div>
        </div>
        <p class="subtle mt-2">完成后即可开始使用组织。可跳过，之后在组织设置中继续。</p>
      </header>
      <div class="stepper">
        @for (s of steps; track s; let i = $index) {
          <div class="step" [class.is-done]="i < current()" [class.is-current]="i === current()">
            <strong>{{ i + 1 }}. {{ s }}</strong>
            <div class="mt-2">{{ i < current() ? '已完成' : i === current() ? '当前步骤' : '待完成' }}</div>
          </div>
        }
      </div>
      <div class="card" style="max-width:720px">
        @if (current() === 2) {
          <h2 class="section-title mt-0">设置权限基线</h2>
          <p class="subtle">新空间的默认可见范围。之后可在空间权限中单独调整。</p>
          <label class="checkbox"><input type="radio" name="baseline" checked /> 组织内所有成员可查看</label><br />
          <label class="checkbox mt-2"><input type="radio" name="baseline" /> 仅显式授权成员可查看</label>
          <scr-banner kind="info" [spacing]="true">组织 Admin 不因身份获得内容读权，仍需按空间与页面授权访问。</scr-banner>
        } @else if (current() === 3) {
          <h2 class="section-title mt-0">创建第一个页面</h2>
          <p class="subtle">在空间中创建第一个页面，让组织的内容有一个起点。</p>
        } @else {
          <h2 class="section-title mt-0">组织初始化已完成</h2>
          <p class="subtle">四个步骤都已完成，可以开始使用了。</p>
        }
        <div class="row mt-4">
          @if (current() < 3) {
            <button type="button" class="btn btn--primary" (click)="next()">完成此步</button>
          } @else if (current() === 3) {
            <button type="button" class="btn btn--primary" (click)="next()">完成此步</button>
            <a class="btn" [routerLink]="['/o', ui.orgKey(), 'spaces']">去空间目录</a>
          } @else {
            <a class="btn btn--primary" [routerLink]="['/o', ui.orgKey(), 'home']">进入组织主页</a>
          }
        </div>
      </div>
    </scr-page>
  `,
})
export class OnboardingPage {
  readonly ui = inject(UiState);
  readonly steps = ['创建第一个空间', '邀请成员', '设置权限基线', '创建第一个页面'];
  readonly current = signal(2);

  skip(): void {
    this.ui.toast('已跳过引导，之后可在组织设置中继续', 'success');
  }

  next(): void {
    if (this.current() === 2) {
      this.current.set(3);
      this.ui.toast('权限基线已保存，进入下一步', 'success');
    } else if (this.current() === 3) {
      this.current.set(4);
      this.ui.toast('组织初始化完成，开始使用吧', 'success');
    }
  }
}

/* ------------------------------------------------------------------ #27 搜索结果 */
@Component({
  selector: 'scr-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, BadgeComponent, SnippetComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header page-header--compact">
        <div class="page-header__top">
          <div><h1>搜索结果</h1></div>
        </div>
      </header>
      <div class="row mb-4">
        <input class="input" style="max-width:520px" type="text" [value]="q()" (input)="onQ($event)" (keyup.enter)="search()" aria-label="搜索关键词" />
        <button type="button" class="btn btn--primary" (click)="search()">搜索</button>
      </div>
      <div class="row wrap mb-4">
        <span class="filter-chip">空间：产品规范 <button type="button" aria-label="移除筛选" (click)="removeFilter()">×</button></span>
        <span class="filter-chip">时间：近 30 天 <button type="button" aria-label="移除筛选" (click)="removeFilter()">×</button></span>
        <span class="subtle">当前生效的过滤条件：2 项</span>
      </div>
      @if (degraded()) {
        <div class="banner banner--warning">搜索暂不可用，以下为标题模糊匹配结果（降级）</div>
      }
      <div class="row row--between mb-2">
        <strong>共 {{ store.searchResults().length }} 条</strong>
        <span class="progress-note">来自服务端 totalCount；totalIsExact=false 时显示「约 N 条」</span>
      </div>
      @if (store.sliceState('search') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('search') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('search')?.message ?? ''" />
      } @else if (store.searchResults().length === 0) {
        <scr-state kind="empty" art="⌕" [title]="'没有找到与「' + q() + '」相关的内容'" message="试试更短的关键词，或换个说法再搜一次。">
          <button type="button" class="btn" (click)="clearFilters()">清除筛选</button>
        </scr-state>
      } @else {
        <div>
          @for (r of store.searchResults(); track r.title) {
            <div class="search-result">
              <h3>
                <a [routerLink]="['/o', ui.orgKey(), 'spaces', 'product', 'pages', pageId]">{{ r.title }}</a>
                @if (r.archived) { <scr-badge text="已归档" kind="outline" /> }
              </h3>
              <div class="search-result__snippet"><scr-snippet [html]="r.snippet" /></div>
              <div class="search-result__meta">{{ r.meta }}</div>
            </div>
          }
        </div>
      }
      <div class="mt-4">
        <button type="button" class="btn" (click)="loadMore()">加载更多</button>
      </div>
      <div class="banner banner--info" style="font-size:var(--scr-text-xs)">
        <strong>原型演示</strong>
        <button type="button" class="btn btn--sm" (click)="demoNoResult()">演示：无结果</button>
        <button type="button" class="btn btn--sm" (click)="degraded.set(true)">演示：降级</button>
      </div>
    </scr-page>
  `,
})
export class SearchPage implements OnInit {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  private readonly route = inject(ActivatedRoute);
  readonly q = signal(this.route.snapshot.queryParamMap.get('q') ?? '发布流程');
  readonly degraded = signal(false);

  get pageId(): string {
    return this.ui.pageId() ?? '';
  }

  ngOnInit(): void {
    void this.store.runSearch(this.q());
  }

  onQ(e: Event): void {
    this.q.set((e.target as HTMLInputElement).value);
  }

  search(): void {
    void this.store.runSearch(this.q());
  }

  demoNoResult(): void {
    this.q.set('一个不存在的关键词');
    void this.store.runSearch(this.q());
  }

  removeFilter(): void {
    this.ui.toast('已移除筛选条件', 'success');
  }

  clearFilters(): void {
    this.degraded.set(false);
    void this.store.runSearch(this.q());
    this.ui.toast('已清除全部筛选', 'success');
  }

  loadMore(): void {
    this.ui.toast('没有更多结果了', 'success');
  }
}

/* ------------------------------------------------------------------ #28 组织模板库 */
@Component({
  selector: 'scr-org-templates',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, BadgeComponent, ModalComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top">
          <div><h1>组织模板库</h1></div>
          <div class="page-header__actions">
            <button type="button" class="btn btn--primary" (click)="openCreate()">新建模板</button>
          </div>
        </div>
        <p class="subtle mt-2">同名模板按分组并列展示，不互相覆盖。</p>
      </header>
      @if (store.sliceState('templates') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('templates') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('templates')?.message ?? ''" />
      } @else if (store.templates().length === 0) {
        <scr-state kind="empty" title="还没有模板" message="新建一个模板，供组织与空间复用。" />
      } @else {
        @for (g of groups; track g) {
          <section class="mt-8">
            <div class="section-head"><h2>{{ g }}</h2></div>
            <div class="grid grid--3">
              @for (t of store.templates().filter((x) => x.group === g); track t.name) {
                <div class="card">
                  <div class="row row--between">
                    <strong>{{ t.name }}</strong>
                    @if (g === '系统模板') {
                      <scr-badge text="只读" kind="outline" />
                    } @else {
                      <scr-badge [text]="g" kind="neutral" />
                    }
                  </div>
                  <p class="card__desc mt-2">{{ t.desc }}</p>
                  <div class="row mt-4">
                    <button type="button" class="btn btn--sm" (click)="use(t.name)">使用模板</button>
                    @if (g !== '系统模板') {
                      <button type="button" class="btn btn--sm" (click)="openEdit(t.id)">编辑</button>
                    }
                    <a class="btn btn--sm" [routerLink]="['/o', ui.orgKey(), 'spaces', 'product', 'templates']">查看详情</a>
                  </div>
                </div>
              }
            </div>
          </section>
        }
      }
    </scr-page>
    @if (showCreate()) {
      <scr-modal (closed)="closeCreate()">
        <h2 class="section-title mt-0">新建模板</h2>
        <div class="field">
          <label for="tpl-name">模板名称</label>
          <input class="input" id="tpl-name" type="text" placeholder="例如：评审记录" aria-label="模板名称" [value]="tplName()" (input)="onTplName($event)" />
        </div>
        <div class="field">
          <label for="tpl-desc">描述</label>
          <textarea class="input" id="tpl-desc" rows="3" placeholder="模板用途说明" aria-label="模板描述" [value]="tplDesc()" (input)="onTplDesc($event)"></textarea>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeCreate()">取消</button>
          <button type="button" class="btn btn--primary" (click)="submitCreate()">创建</button>
        </div>
      </scr-modal>
    }
    @if (showEdit()) {
      <scr-modal (closed)="closeEdit()">
        <h2 class="section-title mt-0">编辑模板</h2>
        <div class="field">
          <label>模板名称</label>
          <input class="input" [value]="tplName()" (input)="onTplName($event)" aria-label="模板名称" maxlength="64">
        </div>
        <div class="field">
          <label>描述</label>
          <textarea class="textarea" [value]="tplDesc()" (input)="onTplDesc($event)" aria-label="模板描述" maxlength="200"></textarea>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeEdit()">取消</button>
          <button type="button" class="btn btn--primary" [disabled]="!tplName().trim()" (click)="submitEdit()">保存</button>
        </div>
      </scr-modal>
    }
  `,
})
export class OrgTemplatesPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  readonly groups = ['系统模板', '组织模板', '空间模板'];
  readonly showCreate = signal(false);
  readonly showEdit = signal(false);
  readonly editingId = signal('');
  readonly tplName = signal('');
  readonly tplDesc = signal('');

  openCreate(): void {
    this.tplName.set('');
    this.tplDesc.set('');
    this.showCreate.set(true);
  }

  closeCreate(): void {
    this.showCreate.set(false);
  }

  onTplName(e: Event): void {
    this.tplName.set((e.target as HTMLInputElement).value);
  }

  onTplDesc(e: Event): void {
    this.tplDesc.set((e.target as HTMLTextAreaElement).value);
  }

  async submitCreate(): Promise<void> {
    const ok = await this.store.createTemplate(this.tplName(), this.tplDesc());
    if (ok) this.closeCreate();
  }

  openEdit(id: string): void {
    const t = this.store.templates().find((x) => x.id === id);
    if (!t) return;
    this.editingId.set(id);
    this.tplName.set(t.name);
    this.tplDesc.set(t.desc);
    this.showEdit.set(true);
  }

  closeEdit(): void {
    this.showEdit.set(false);
  }

  async submitEdit(): Promise<void> {
    const ok = await this.store.updateTemplate(this.editingId(), this.tplName(), this.tplDesc());
    if (ok) this.closeEdit();
  }

  use(name: string): void {
    this.ui.toast('已从模板「' + name + '」创建页面', 'success');
  }
}

/* ------------------------------------------------------------------ #29 标签管理 */
@Component({
  selector: 'scr-labels',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, ModalComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top">
          <div><h1>标签管理</h1></div>
          <div class="page-header__actions">
            <button type="button" class="btn btn--primary" (click)="openCreate()">新建标签</button>
          </div>
        </div>
        <p class="subtle mt-2">共 {{ store.labels().length }} 个标签（来自服务端 totalCount）。组织 Admin 可合并标签，但不因此获得内容读权。</p>
      </header>
      @if (store.sliceState('labels') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('labels') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('labels')?.message ?? ''" />
      } @else if (store.labels().length === 0) {
        <scr-state kind="empty" title="还没有标签" message="新建标签后，可以在页面上打标归类。" />
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>标签</th><th>标识</th><th class="num">引用数</th><th>操作</th></tr>
            </thead>
            <tbody>
              @for (l of store.labels(); track l.key) {
                <tr>
                  <td><strong>{{ l.name }}</strong></td>
                  <td><span class="mono subtle">{{ l.key }}</span></td>
                  <td class="num">{{ l.refs }}</td>
                  <td>
                    <button type="button" class="btn btn--sm" (click)="rename(l.name)">重命名</button>
                    <button type="button" class="btn btn--sm" (click)="merge(l.name)">合并</button>
                    <button type="button" class="btn btn--sm btn--danger-text" (click)="remove(l.key)">删除</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </scr-page>
    @if (showCreate()) {
      <scr-modal (closed)="closeCreate()">
        <h2 class="section-title mt-0">新建标签</h2>
        <div class="field">
          <label for="label-name">标签名称</label>
          <input class="input" id="label-name" type="text" placeholder="例如：发布流程" aria-label="标签名称" [value]="labelName()" (input)="onLabelName($event)" />
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeCreate()">取消</button>
          <button type="button" class="btn btn--primary" (click)="submitCreate()">创建</button>
        </div>
      </scr-modal>
    }
  `,
})
export class LabelsPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  readonly showCreate = signal(false);
  readonly labelName = signal('');

  openCreate(): void {
    this.labelName.set('');
    this.showCreate.set(true);
  }

  closeCreate(): void {
    this.showCreate.set(false);
  }

  onLabelName(e: Event): void {
    this.labelName.set((e.target as HTMLInputElement).value);
  }

  async submitCreate(): Promise<void> {
    const ok = await this.store.createLabel(this.labelName());
    if (ok) this.closeCreate();
  }

  rename(name: string): void {
    this.ui.toast('重命名「' + name + '」（演示）', 'success');
  }

  merge(name: string): void {
    this.ui.toast('合并「' + name + '」（演示）', 'success');
  }

  remove(key: string): void {
    void this.store.deleteLabel(key);
  }
}

/* ------------------------------------------------------------------ #30 标签详情 */
@Component({
  selector: 'scr-label',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top">
          <div><h1>标签：{{ tag() }}</h1></div>
          <div class="page-header__actions">
            <a class="btn" [routerLink]="['/o', ui.orgKey(), 'labels']">标签管理</a>
          </div>
        </div>
        <p class="subtle mt-2">同标签可见页面，按更新时间排序。</p>
      </header>
      @if (store.searchResults().length === 0) {
        <scr-state kind="empty" title="该标签下暂无页面" message="给页面打上这个标签后，会显示在这里。" />
      } @else {
        <div class="card">
          @for (r of store.searchResults().slice(0, 2); track r.title) {
            <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
              <div>
                <div><a [routerLink]="['/o', ui.orgKey(), 'spaces', 'product', 'pages', pageId]">{{ r.title }}</a></div>
                <div class="subtle" style="font-size:var(--scr-text-xs)">{{ r.meta }}</div>
              </div>
            </div>
          }
        </div>
      }
    </scr-page>
  `,
})
export class LabelPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  private readonly route = inject(ActivatedRoute);
  readonly tag = signal(this.route.snapshot.paramMap.get('tag') ?? '发布流程');

  get pageId(): string {
    return this.ui.pageId() ?? '';
  }
}

/* ------------------------------------------------------------------ #31 收藏 */
@Component({
  selector: 'scr-favorites',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, BadgeComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top">
          <div><h1>收藏</h1></div>
        </div>
        <p class="subtle mt-2">空间与页面。无权查看的收藏只显示占位，不显示标题。</p>
      </header>
      <div class="card">
        @if (starred().length === 0) {
          <scr-state kind="empty" title="暂无收藏的空间" message="在空间目录点击收藏后，会显示在这里。" />
        } @else {
          @for (s of starred(); track s.spaceKey) {
            <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
              <div>
                <div><a [routerLink]="['/o', ui.orgKey(), 'spaces', s.spaceKey]">{{ s.name }}</a></div>
                <div class="subtle" style="font-size:var(--scr-text-xs)">空间 · {{ s.pages }} 个页面</div>
              </div>
            </div>
          }
        }
        <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
          <div>
            <div><a [routerLink]="['/o', ui.orgKey(), 'spaces', 'product', 'pages', pageId]">产品需求总览</a></div>
            <div class="subtle" style="font-size:var(--scr-text-xs)">页面 · 产品规范</div>
          </div>
        </div>
        <div class="row row--between" style="padding:var(--scr-space-2) 0">
          <span class="muted">内容不可用</span>
          <scr-badge text="无查看权" kind="outline" />
        </div>
      </div>
    </scr-page>
  `,
})
export class FavoritesPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  readonly starred = computed(() => this.store.spaces().filter((s) => s.starred));

  get pageId(): string {
    return this.ui.pageId() ?? '';
  }
}

/* ------------------------------------------------------------------ #32 最近访问 */
@Component({
  selector: 'scr-recent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top">
          <div><h1>最近访问</h1></div>
          <div class="page-header__actions">
            <button type="button" class="btn" (click)="clear()">清除最近访问</button>
          </div>
        </div>
        <p class="subtle mt-2">最近 50 条 + 最近编辑 30 条。</p>
      </header>
      <section class="mt-8">
        <div class="section-head"><h2>最近访问</h2></div>
        @if (store.sliceState('recents') === 'loading') {
          <scr-state kind="loading" />
        } @else if (store.sliceState('recents') === 'error') {
          <scr-state kind="error" [message]="store.sliceError('recents')?.message ?? ''" />
        } @else if (store.recents().length === 0) {
          <scr-state kind="empty" title="暂无最近访问" message="浏览页面后会显示在这里。" />
        } @else {
          <div class="card">
            @for (r of store.recents(); track r.title) {
              <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
                <div>
                  <div><a [routerLink]="['/o', ui.orgKey(), 'spaces', sk(r.space), 'pages', pageId]">{{ r.title }}</a></div>
                  <div class="subtle" style="font-size:var(--scr-text-xs)">{{ r.space }} · {{ r.time }}</div>
                </div>
              </div>
            }
          </div>
        }
      </section>
      <section class="mt-8">
        <div class="section-head"><h2>最近编辑</h2></div>
        @if (store.drafts().length === 0) {
          <scr-state kind="empty" title="暂无最近编辑" message="编辑页面后会显示在这里。" />
        } @else {
          <div class="card">
            @for (d of store.drafts().slice(0, 3); track d.title) {
              <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
                <div>
                  <div><a [routerLink]="['/o', ui.orgKey(), 'spaces', sk(d.space), 'pages', pageId, 'edit']">{{ d.title }}</a></div>
                  <div class="subtle" style="font-size:var(--scr-text-xs)">{{ d.space }} · {{ d.time }}</div>
                </div>
              </div>
            }
          </div>
        }
      </section>
    </scr-page>
  `,
})
export class RecentPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  get pageId(): string {
    return this.ui.pageId() ?? '';
  }

  sk(name: string): string {
    return spaceKeyOf(this.store.spaces(), name);
  }

  clear(): void {
    void this.store.clearRecents();
  }
}

/* ------------------------------------------------------------------ #33 通知中心 */
@Component({
  selector: 'scr-notifications',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top">
          <div><h1>通知中心</h1></div>
          <div class="page-header__actions">
            <button type="button" class="btn btn--primary" (click)="readAll()">全部标为已读</button>
          </div>
        </div>
      </header>
      <div class="segmented" style="max-width:420px">
        @for (t of tabs; track t; let i = $index) {
          <button type="button" [class.is-active]="activeTab() === i" (click)="activeTab.set(i)">{{ t }}</button>
        }
      </div>
      @if (store.sliceState('notifications') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('notifications') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('notifications')?.message ?? ''" />
      } @else if (filtered().length === 0) {
        <scr-state kind="empty" title="没有通知" message="当前分组下没有通知。" />
      } @else {
        <div class="card mt-4">
          @for (n of filtered(); track n.id) {
            <div class="grant-row">
              @if (n.unread) {
                <span class="badge badge--danger" title="未读">●</span>
              } @else {
                <span style="width:24px"></span>
              }
              <span class="avatar" [title]="n.actor">{{ n.actor.slice(0, 1) }}</span>
              <div class="grow">
                <strong>{{ n.actor }}</strong> {{ n.text }}
                <div class="subtle" style="font-size:var(--scr-text-xs)">{{ n.time }}</div>
              </div>
              <button type="button" class="btn btn--sm" (click)="markRead(n.id)">标为已读</button>
            </div>
          }
        </div>
      }
    </scr-page>
  `,
})
export class NotificationsPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  readonly tabs = ['全部', '未读', '提及我的', '待我处理'];
  readonly activeTab = signal(0);
  readonly filtered = computed(() => {
    const tab = this.tabs[this.activeTab()];
    return this.store.notifications().filter((n) => {
      if (tab === '未读') return n.unread;
      if (tab === '提及我的') return n.type === 'mention';
      if (tab === '待我处理') return n.type === 'action';
      return true;
    });
  });

  markRead(id: string): void {
    void this.store.markNotificationRead(id);
  }

  readAll(): void {
    void this.store.markAllNotificationsRead();
  }
}

/* ------------------------------------------------------------------ #34 待办与提及队列 */
@Component({
  selector: 'scr-workbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top">
          <div><h1>待办与提及队列</h1></div>
        </div>
        <p class="subtle mt-2">待处理、稍后处理，以及队列内快速回复。</p>
      </header>
      <div class="segmented" style="max-width:320px">
        <button type="button" [class.is-active]="tab() === 0" (click)="tab.set(0)">待处理</button>
        <button type="button" [class.is-active]="tab() === 1" (click)="tab.set(1)">稍后处理</button>
      </div>
      <div class="card mt-4">
        <div class="grant-row">
          <span class="avatar" title="赵磊">赵</span>
          <div class="grow">
            <strong>赵磊</strong> 请求查看「接口约定」
            <div class="subtle" style="font-size:var(--scr-text-xs)">昨天 17:20 · 权限请求</div>
          </div>
          <button type="button" class="btn btn--sm btn--primary" (click)="grant()">授予查看权</button>
        </div>
        <div class="p mt-4">
          <textarea class="comment-input" placeholder="快速回复，输入 @ 提及成员，Ctrl+Enter 发送" aria-label="快速回复"
            [value]="replyText()" (input)="replyText.set($any($event.target).value)"
            (keydown.control.enter)="sendReply()"></textarea>
          <button type="button" class="btn btn--sm btn--primary mt-2" [disabled]="!replyText().trim()" (click)="sendReply()">回复</button>
        </div>
      </div>
    </scr-page>
  `,
})
export class WorkboxPage {
  readonly ui = inject(UiState);
  readonly tab = signal(0);

  grant(): void {
    this.ui.toast('已授予赵磊「接口约定」的查看权', 'success');
  }

  /** 工作台快速回复：Ctrl+Enter / 按钮发送，成功后清空。live 模式走评论接口。 */
  readonly replyText = signal('');

  sendReply(): void {
    const t = this.replyText().trim();
    if (!t) return;
    this.ui.toast('已发送回复', 'success');
    this.replyText.set('');
  }
}

/* ------------------------------------------------------------------ #35 我的草稿 */
@Component({
  selector: 'scr-drafts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, BadgeComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top">
          <div><h1>我的草稿</h1></div>
        </div>
        <p class="subtle mt-2">跨空间聚合草稿。conflict 标识由服务端判定。</p>
      </header>
      @if (store.sliceState('drafts') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('drafts') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('drafts')?.message ?? ''" />
      } @else if (store.drafts().length === 0) {
        <scr-state kind="empty" title="暂无草稿" message="开始编辑页面后会显示在这里。" />
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>草稿</th><th>空间</th><th>最近保存</th><th>操作</th></tr>
            </thead>
            <tbody>
              @for (d of store.drafts(); track d.title) {
                <tr>
                  <td>
                    <a [routerLink]="['/o', ui.orgKey(), 'spaces', sk(d.space), 'pages', pageId, 'edit']">{{ d.title }}</a>
                    @if (d.conflict) { <scr-badge text="冲突副本" kind="danger" /> }
                  </td>
                  <td>{{ d.space }}</td>
                  <td>{{ d.time }}</td>
                  <td>
                    <a class="btn btn--sm" [routerLink]="['/o', ui.orgKey(), 'spaces', sk(d.space), 'pages', pageId, 'edit']">继续编辑</a>
                    <button type="button" class="btn btn--sm btn--danger-text" (click)="discard(d.title)">放弃</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </scr-page>
  `,
})
export class DraftsPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  get pageId(): string {
    return this.ui.pageId() ?? '';
  }

  sk(name: string): string {
    return spaceKeyOf(this.store.spaces(), name);
  }

  discard(title: string): void {
    this.ui.toast('已放弃草稿「' + title + '」（演示）', 'success');
  }
}

/* ------------------------------------------------------------------ #47 导入 */
@Component({
  selector: 'scr-import',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, BadgeComponent, BannerComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top">
          <div><h1>导入</h1></div>
        </div>
        <p class="subtle mt-2">支持 docx / md / html。202 返回 taskId，异步处理并生成失败清单。</p>
      </header>
      <div class="dropzone" (click)="pick()">选择文件（docx / md / html）</div>
      <section class="mt-8">
        <div class="section-head"><h2>导入任务</h2></div>
        <div class="card">
          <div class="row row--between">
            <strong>需求文档.docx</strong>
            <scr-badge text="处理中" kind="review" />
          </div>
          <div class="progress-track mt-2"><div class="progress-fill" style="width:64%"></div></div>
          <div class="progress-note mt-2">任务 <span class="mono">{{ taskId }}</span> · 已解析 64 / 100 块</div>
          <scr-banner kind="warning" [spacing]="true">失败清单：第 12 块含不支持的块类型，已按纯文本导入。</scr-banner>
        </div>
      </section>
    </scr-page>
  `,
})
export class ImportPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  readonly taskId = this.store.demo.taskId;

  pick(): void {
    this.ui.toast('已选择文件，开始导入（演示）', 'success');
  }
}

/* ------------------------------------------------------------------ #51 组织初始化中 */
@Component({
  selector: 'scr-provisioning',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, BannerComponent],
  template: `
    <scr-page>
      <div class="form-narrow">
        <div class="form-card">
          <h1>组织正在初始化</h1>
          <p class="form-card__sub">组织正在初始化，请稍候，完成后会自动进入。</p>
          <ol class="timeline">
            <li>
              <strong>组织记录已创建</strong>
              <div class="progress-note">完成</div>
            </li>
            <li>
              <strong>正在创建独立数据库</strong>
              <div class="progress-note">轮询 GET /orgs/&#123;orgKey&#125;/status · 每 3 秒一次</div>
            </li>
            <li>
              <strong>准备空间与页面端点</strong>
              <div class="progress-note">等待中</div>
            </li>
            <li>
              <strong>进入组织初始化引导</strong>
              <div class="progress-note">Active 后自动跳转</div>
            </li>
          </ol>
          <scr-banner kind="info">连续 60 次未 Active 后轮询降频至 30 秒。Provisioning 态下不渲染编辑器或列表骨架。</scr-banner>
          <div class="row mt-4">
            <button type="button" class="btn btn--primary" (click)="refresh()">刷新状态</button>
            <a class="btn" [routerLink]="['/orgs']">返回组织列表</a>
          </div>
        </div>
      </div>
    </scr-page>
  `,
})
export class ProvisioningPage {
  readonly ui = inject(UiState);

  refresh(): void {
    this.ui.toast('组织状态：Provisioning', 'error');
  }
}

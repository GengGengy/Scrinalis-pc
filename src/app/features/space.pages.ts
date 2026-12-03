/* =============================================================================
 * 空间与页面（#13–#26）—— 对应原型 js/pages.js 的 P[13]…P[26]。
 * 文案与结构逐字对齐原型；样式类取自全局 styles.scss（与原型 app.css 同源）。
 *
 * 数据层：页面一律读 AppStore 信号 + 调 AppStore 动作
 *（成功/失败 toast 由 Store 统一给出，页面不重复提示、不手改数组）；
 * 列表用 sliceState()/sliceError() 呈现 loading / error / empty 三态。
 * // TODO(api/editor): 接入 TipTap 3.x StarterKit（依赖已安装）
 * ============================================================================= */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AppStore } from '../core/store/app-store.service';
import { DemoData } from '../core/demo-data';
import type { CommentRow, MemberRow, SpaceRow, TrashRow, TreeNode } from '../core/demo-data';
import { UiState } from '../core/ui-state.service';
import {
  BadgeComponent,
  BannerComponent,
  IconComponent,
  ModalComponent,
  PageComponent,
  StateViewComponent,
} from '../shared/ui';

/* ---------------------------------------------------------------- 通用辅助 */

/** 状态徽标映射（原型 statusBadge()） */
function statusBadge(status: string): { text: string; kind: string } {
  const map: Record<string, [string, string]> = {
    draft: ['草稿', 'neutral'],
    review: ['评审中', 'review'],
    published: ['已发布', 'published'],
    deprecated: ['已废弃', 'outline'],
  };
  const b = map[status] ?? map['draft'];
  return { text: b[0], kind: b[1] };
}

/** 统计页面树节点数（空间首页页面数） */
function countTree(nodes: TreeNode[]): number {
  return nodes.reduce((n, x) => n + 1 + countTree(x.children), 0);
}

/** 文件大小展示标签 */
function sizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** 按扩展名粗分附件类型 */
function detectType(name: string): string {
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) return '图片';
  if (['doc', 'docx', 'pdf', 'ppt', 'pptx', 'xls', 'xlsx', 'md', 'txt', 'csv'].includes(ext)) return '文档';
  return '文件';
}

/* ============================================================== P[13] 空间目录 */
@Component({
  selector: 'scr-space-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BadgeComponent, PageComponent, StateViewComponent, ModalComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>空间目录</h1>
        </div><div class="page-header__actions">
          <button type="button" class="btn btn--primary" (click)="openCreate()">新建空间</button>
        </div></div>
        <p class="subtle mt-2">仅列出你有查看权的空间。共 {{ store.spaces().length }} 个空间（来自服务端 totalCount）。</p>
      </header>
      <div class="row mb-4">
        <input class="input" style="max-width:320px" placeholder="搜索空间名称" aria-label="搜索空间名称" [value]="query()" (input)="onQuery($event)">
        <select class="select" style="max-width:180px" aria-label="类型过滤" (change)="onType($event)">
          <option>全部类型</option><option>团队空间</option><option>共享空间</option><option>个人空间</option>
        </select>
        <select class="select" style="max-width:180px" aria-label="排序">
          <option>最近更新</option><option>名称</option><option>页面数</option>
        </select>
      </div>
      @if (store.sliceState('spaces') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('spaces') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('spaces')?.message ?? ''" />
      } @else if (!store.spaces().length) {
        <scr-state kind="empty" title="还没有空间" message="点击右上角「新建空间」创建第一个空间。" />
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>空间</th><th>类型</th><th class="num">页面数</th><th>最近更新</th><th>操作</th></tr></thead>
          <tbody>
            @for (s of filtered(); track s.spaceKey) {
              <tr>
                <td>
                  <a [routerLink]="['/o', ui.orgKey(), 'spaces', s.spaceKey]">{{ s.name }}</a>
                  @if (s.archived) { <scr-badge text="已归档" kind="outline" /> }
                  <div class="subtle mono" style="font-size:var(--scr-text-xs)">{{ s.spaceKey }}</div>
                </td>
                <td>{{ s.type }}</td>
                <td class="num">{{ s.pages }}</td>
                <td>{{ s.updated }}</td>
                <td>
                  <button type="button" class="btn btn--sm" [attr.aria-label]="s.starred ? '取消收藏' : '收藏此空间'" (click)="star(s)">
                    {{ s.starred ? '★ 已收藏' : '☆ 收藏' }}
                  </button>
                  <a class="btn btn--sm" [routerLink]="['/o', ui.orgKey(), 'spaces', s.spaceKey]">打开</a>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="table-empty">暂无数据</td></tr>
            }
          </tbody>
        </table></div>
      }
    </scr-page>

    @if (showCreate()) {
      <scr-modal (closed)="closeCreate()">
        <h2>新建空间</h2>
        <div class="field">
          <label>空间名称</label>
          <input class="input" placeholder="例如：产品规范" aria-label="空间名称" [value]="name()" (input)="onName($event)">
        </div>
        <div class="field">
          <label>空间标识 spaceKey</label>
          <input class="input mono" placeholder="product" aria-label="空间标识" [value]="key()" (input)="onKey($event)">
          <span class="hint">组织内唯一（含已归档空间）；以字母开头，2–32 位小写字母/数字/连字符。</span>
        </div>
        <div class="field">
          <label>类型</label>
          <select class="select" aria-label="类型" (change)="onTypeSelect($event)">
            <option value="team">团队空间</option>
            <option value="shared">共享空间</option>
            <option value="personal">个人空间</option>
          </select>
        </div>
        <div class="field">
          <label>描述</label>
          <textarea class="textarea" aria-label="描述" [value]="desc()" (input)="onDesc($event)"></textarea>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeCreate()">取消</button>
          <button type="button" class="btn btn--primary" [disabled]="!name().trim() || !key().trim()" (click)="submitCreate()">创建空间</button>
        </div>
      </scr-modal>
    }
  `,
})
export class SpaceListPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  readonly query = signal('');
  readonly typeFilter = signal('全部类型');

  readonly showCreate = signal(false);
  readonly name = signal('');
  readonly key = signal('');
  readonly type = signal<'personal' | 'team' | 'shared'>('team');
  readonly desc = signal('');

  readonly filtered = computed<SpaceRow[]>(() =>
    this.store.spaces().filter(
      (s) =>
        s.name.includes(this.query()) &&
        (this.typeFilter() === '全部类型' || s.type === this.typeFilter()),
    ),
  );

  onQuery(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value.trim());
  }

  onType(e: Event): void {
    this.typeFilter.set((e.target as HTMLSelectElement).value);
  }

  star(s: SpaceRow): void {
    void this.store.toggleStar(s.spaceKey);
  }

  openCreate(): void {
    this.showCreate.set(true);
  }
  closeCreate(): void {
    this.showCreate.set(false);
  }
  onName(e: Event): void {
    this.name.set((e.target as HTMLInputElement).value);
  }
  onKey(e: Event): void {
    this.key.set((e.target as HTMLInputElement).value.trim());
  }
  onTypeSelect(e: Event): void {
    this.type.set((e.target as HTMLSelectElement).value as 'personal' | 'team' | 'shared');
  }
  onDesc(e: Event): void {
    this.desc.set((e.target as HTMLTextAreaElement).value);
  }

  async submitCreate(): Promise<void> {
    const ok = await this.store.createSpace(this.name(), this.key(), this.type(), this.desc());
    if (ok) {
      this.closeCreate();
      this.name.set('');
      this.key.set('');
      this.desc.set('');
    }
  }
}

/* ============================================================== P[14] 新建空间 */
@Component({
  selector: 'scr-space-new',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent],
  template: `
    <scr-page>
      <header class="page-header page-header--compact">
        <div class="page-header__top"><div>
          <h1>新建空间</h1>
        </div><div class="page-header__actions"></div></div>
      </header>
      <div class="form-card" style="max-width:620px">
        <div class="field">
          <label>空间名称</label>
          <input class="input" placeholder="例如：产品规范" aria-label="空间名称" [value]="name()" (input)="onName($event)">
        </div>
        <div class="field">
          <label>空间标识 spaceKey</label>
          <input class="input mono" placeholder="product" aria-label="空间标识" [value]="spaceKeyValue()" (input)="onKey($event)">
          <span class="hint">组织内唯一，含已归档空间。</span>
          @if (keyTaken()) { <span class="error">该空间标识已被占用（含已归档空间）</span> }
        </div>
        <div class="field">
          <label>类型</label>
          <select class="select" aria-label="类型" (change)="onTypeSelect($event)">
            <option value="team">团队空间</option><option value="shared">共享空间</option><option value="personal">个人空间</option>
          </select>
        </div>
        <div class="field">
          <label>描述</label>
          <textarea class="textarea" aria-label="描述" [value]="desc()" (input)="onDesc($event)"></textarea>
        </div>
        <div class="field">
          <label>负责人</label>
          <input class="input" placeholder="输入姓名或邮箱" aria-label="负责人">
          <span class="hint">只查询当前组织成员</span>
        </div>
        <button type="button" class="btn btn--primary" (click)="create()">创建空间</button>
        <a class="btn" [routerLink]="['/o', ui.orgKey(), 'spaces']">取消</a>
      </div>
    </scr-page>
  `,
})
export class SpaceNewPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  private readonly router = inject(Router);

  readonly name = signal('');
  readonly spaceKeyValue = signal('');
  readonly type = signal<'personal' | 'team' | 'shared'>('team');
  readonly desc = signal('');
  readonly keyTaken = computed(() => this.store.spaces().some((s) => s.spaceKey === this.spaceKeyValue()));

  onName(e: Event): void {
    this.name.set((e.target as HTMLInputElement).value);
  }
  onKey(e: Event): void {
    this.spaceKeyValue.set((e.target as HTMLInputElement).value.trim());
  }
  onTypeSelect(e: Event): void {
    this.type.set((e.target as HTMLSelectElement).value as 'personal' | 'team' | 'shared');
  }
  onDesc(e: Event): void {
    this.desc.set((e.target as HTMLTextAreaElement).value);
  }

  async create(): Promise<void> {
    if (!this.name().trim()) {
      this.ui.toast('请填写空间名称', 'error');
      return;
    }
    if (this.keyTaken()) {
      this.ui.toast('该空间标识已被占用（含已归档空间）', 'error');
      return;
    }
    const ok = await this.store.createSpace(this.name(), this.spaceKeyValue(), this.type(), this.desc());
    if (ok) this.router.navigate(['/o', this.ui.orgKey(), 'spaces']);
  }
}

/* ============================================================== P[15] 空间首页 */
@Component({
  selector: 'scr-space-home',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BadgeComponent, PageComponent, StateViewComponent, ModalComponent, BannerComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>{{ ui.spaceName() }}</h1>
        </div><div class="page-header__actions">
          <button type="button" class="btn" aria-label="收藏此空间" (click)="star()">收藏此空间</button>
          <a class="btn" [routerLink]="permLink">空间权限</a>
          <button type="button" class="btn btn--primary" (click)="openCreate()">新建页面</button>
        </div></div>
        <p class="subtle mt-2"><span class="mono">{{ ui.spaceKey() }}</span> · 团队空间 · {{ pages() }} 个页面@if (ui.isDefaultSpace()) { · <scr-badge text="默认空间" kind="accent" /> }</p>
      </header>
      @if (ui.isDefaultSpace()) {
        <scr-banner kind="info">这是「{{ ui.orgName() }}」的默认空间：新成员与登录落点会进入这里。可在空间设置中把其他空间设为默认。</scr-banner>
      }
      <scr-banner kind="info">侧栏可在「页面树 / 最近编辑 / 收藏」之间切换；编辑器路由下侧栏默认折叠为图标态。</scr-banner>

      @if (!store.treeData().length) {
        <scr-state kind="empty" title="空间还没有页面" message="点击右上角「新建页面」创建第一篇页面。" />
      }

      <section class="mt-8"><div class="section-head"><h2>最近更新</h2><a [routerLink]="pageLink">打开空间首页页面</a></div>
        @if (store.sliceState('recents') === 'loading') {
          <scr-state kind="loading" />
        } @else if (store.sliceState('recents') === 'error') {
          <scr-state kind="error" [message]="store.sliceError('recents')?.message ?? ''" />
        } @else if (!store.recents().length) {
          <scr-state kind="empty" title="暂无最近更新" message="空间成员编辑页面后会出现在这里。" />
        } @else {
          <div class="card">
            @for (r of recents(); track r.title) {
              <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
                <div>
                  <div><a [routerLink]="pageLink">{{ r.title }}</a></div>
                  <div class="subtle" style="font-size:var(--scr-text-xs)">{{ r.space }} · {{ r.time }}</div>
                </div>
              </div>
            }
          </div>
        }
      </section>

      <div class="grid grid--2">
        <section class="mt-8"><div class="section-head"><h2>空间信息</h2></div>
          <div class="card">
            <div class="row row--between"><span>负责人</span><strong>王敏</strong></div>
            <div class="row row--between mt-2"><span>创建时间</span><strong>2026-03-12</strong></div>
            <div class="row row--between mt-2"><span>权限基线</span><strong>所有成员可查看</strong></div>
          </div>
        </section>
        <section class="mt-8"><div class="section-head"><h2>空间管理</h2></div>
          <div class="card stack">
            <a [routerLink]="permLink">空间权限</a>
            <a [routerLink]="templatesLink">空间模板库</a>
            <a [routerLink]="settingsLink">空间设置</a>
            <a [routerLink]="trashLink">空间回收站</a>
          </div>
        </section>
      </div>
    </scr-page>

    @if (showCreate()) {
      <scr-modal (closed)="closeCreate()">
        <h2>新建页面</h2>
        <div class="field">
          <label>页面标题</label>
          <input class="input" placeholder="例如：发布流程规范" aria-label="页面标题" [value]="newTitle()" (input)="onNewTitle($event)">
        </div>
        <div class="field">
          <label>权限</label>
          <div class="row">
            <label class="checkbox"><input type="radio" name="create-page-perm" value="inherit" [checked]="perm() === 'inherit'" (change)="perm.set('inherit')">继承空间默认权限</label>
            <label class="checkbox"><input type="radio" name="create-page-perm" value="custom" [checked]="perm() === 'custom'" (change)="perm.set('custom')">自定义权限</label>
          </div>
          <span class="hint">自定义权限可在创建后的「页面权限」中继续调整。</span>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeCreate()">取消</button>
          <button type="button" class="btn btn--primary" [disabled]="!newTitle().trim()" (click)="submitCreate()">创建</button>
        </div>
      </scr-modal>
    }
  `,
})
export class SpaceHomePage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  private readonly router = inject(Router);

  readonly showCreate = signal(false);
  readonly newTitle = signal('');
  readonly perm = signal<'inherit' | 'custom'>('inherit');

  readonly pages = computed(() => countTree(this.store.treeData()));
  readonly recents = computed(() => this.store.recents().slice(0, 5));

  get permLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'permissions'];
  }
  get templatesLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'templates'];
  }
  get settingsLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'settings'];
  }
  get trashLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'trash'];
  }
  get pageLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'pages', this.store.page().id];
  }

  async star(): Promise<void> {
    await this.store.toggleStar(this.ui.spaceKey());
  }

  openCreate(): void {
    this.showCreate.set(true);
  }
  closeCreate(): void {
    this.showCreate.set(false);
  }
  onNewTitle(e: Event): void {
    this.newTitle.set((e.target as HTMLInputElement).value);
  }

  async submitCreate(): Promise<void> {
    const id = await this.store.createPage(this.ui.spaceKey(), this.newTitle(), this.perm());
    if (!id) return;
    this.closeCreate();
    this.newTitle.set('');
    this.router.navigate(['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'pages', id, 'edit']);
  }
}

/* ============================================================== P[16] 页面视图 */
@Component({
  selector: 'scr-page-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BadgeComponent, PageComponent, StateViewComponent, ModalComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>{{ store.page().title }} <scr-badge [text]="status().text" [kind]="status().kind" /></h1>
          <div class="page-header__meta">
            <span class="avatar" [attr.title]="store.page().creator">{{ store.page().creator.slice(0, 1) }}</span>
            <span>{{ store.page().creator }}</span>
            <span class="muted">·</span>
            <span>最后更新 {{ store.page().updated }}</span>
            <span class="muted">·</span>
            <span>{{ store.page().words }} 字</span>
            <span class="muted">·</span>
            <span class="mono">v{{ store.page().version }}</span>
          </div>
        </div><div class="page-header__actions">
          <a class="btn btn--primary" [routerLink]="editLink">编辑</a>
          <button type="button" class="btn" aria-label="收藏此页面" (click)="star()">收藏此页面</button>
          <button type="button" class="btn" (click)="copyLink()">复制链接</button>
          <button type="button" class="btn" (click)="exportPage()">导出本页</button>
          <span style="position:relative;display:inline-flex">
            <button type="button" class="btn" aria-label="更多操作" aria-haspopup="menu" [attr.aria-expanded]="moreOpen()" (click)="toggleMore()">更多操作</button>
            @if (moreOpen()) {
              <div class="popover" style="right:0;top:calc(100% + 6px)" role="menu">
                <button type="button" class="popover__item" role="menuitem" (click)="openRename()">重命名</button>
                <button type="button" class="popover__item" role="menuitem" (click)="publishNow()">发布</button>
                <div class="popover__sep"></div>
                <button type="button" class="popover__item" role="menuitem" (click)="openDelete()">删除</button>
              </div>
            }
          </span>
        </div></div>
      </header>

      <div class="editor-shell"><div class="editor-main">
        <div class="doc">
          <h2>背景</h2><p>本页汇总产品需求的整体范围与优先级，供空间成员对齐。所有术语按术语表使用。</p>
          <h2>范围</h2><p>覆盖空间与页面管理、块级编辑、评论与权限。<span class="comment-anchor">发布流程</span> 由单独页面承载。</p>
          <p class="panel-block">信息：本页处于评审中，发布前请确认检查清单已完成。</p>
          <h3>验收关注点</h3><ol><li>权限判定只来自服务端授权。</li><li>块级评论锚点依赖稳定 blockId。</li><li>搜索结果计数来自服务端 totalCount。</li></ol>
          <blockquote>页面标题不进入 URL；重命名不会导致链接失效。</blockquote>
          <p>相关附件见 <a [routerLink]="attachmentsLink">附件管理（3）</a>。</p>
        </div>

        <section class="mt-8"><div class="section-head"><h2>页面级评论</h2></div>
          <div class="card">
            @if (store.sliceState('comments') === 'loading') {
              <scr-state kind="loading" />
            } @else if (store.sliceState('comments') === 'error') {
              <scr-state kind="error" [message]="store.sliceError('comments')?.message ?? ''" />
            } @else if (!store.comments().length) {
              <scr-state kind="empty" title="还没有评论" message="在下方输入框发表第一条评论。" />
            } @else {
              @for (c of store.comments(); track c.id) {
                <article class="comment-card" role="article" [attr.aria-label]="c.author + ' 的评论'">
                  <div class="comment-card__head">
                    <span class="avatar" [attr.title]="c.author">{{ c.initial }}</span>
                    <strong>{{ c.author }}</strong><span class="muted">{{ c.time }}</span>
                  </div>
                  <div class="comment-card__body">{{ c.body }}</div>
                  <div class="row">
                    <button type="button" class="btn btn--sm" (click)="reply()">回复</button>
                    @if (c.state === 'resolved') {
                      <scr-badge text="已解决 · 林雨 11-29" kind="published" />
                    } @else {
                      <button type="button" class="btn btn--sm" (click)="toggleResolve(c)">标记已解决</button>
                    }
                    <button type="button" class="icon-btn" aria-label="复制评论链接" (click)="copyLink()">⋯</button>
                  </div>
                </article>
              }
            }
            <textarea class="comment-input mt-4" placeholder="写下评论，输入 &#64; 提及成员" aria-label="评论输入框"
              [value]="commentText()" (input)="onCommentInput($event)"></textarea>
            <div class="row mt-2">
              <button type="button" class="btn btn--sm btn--primary" (click)="submitComment()">发表评论</button>
              <span class="progress-note">提交失败会显示「未发送」与重试按钮</span>
            </div>
          </div>
        </section>
      </div><aside class="comment-layer" aria-label="行内评论浮层">
        <div class="row row--between"><strong>行内评论</strong><scr-badge text="2 条未解决" /></div>
        @for (c of store.comments().slice(0, 2); track c.id) {
          <article class="comment-card" role="article" [attr.aria-label]="c.author + ' 的评论'">
            <div class="comment-card__head">
              <span class="avatar" [attr.title]="c.author">{{ c.initial }}</span>
              <strong>{{ c.author }}</strong><span class="muted">{{ c.time }}</span>
            </div>
            <div class="comment-card__body">{{ c.body }}</div>
            <div class="row">
              <button type="button" class="btn btn--sm" (click)="reply()">回复</button>
              @if (c.state === 'resolved') {
                <scr-badge text="已解决 · 林雨 11-29" kind="published" />
              } @else {
                <button type="button" class="btn btn--sm" (click)="toggleResolve(c)">标记已解决</button>
              }
              <button type="button" class="icon-btn" aria-label="复制评论链接" (click)="copyLink()">⋯</button>
            </div>
          </article>
        }
        <button type="button" class="btn btn--sm" (click)="openCommentDrawer()">在抽屉中查看</button>
      </aside></div>
    </scr-page>

    @if (showRename()) {
      <scr-modal (closed)="closeRename()">
        <h2>重命名页面</h2>
        <div class="field">
          <label>新标题</label>
          <input class="input" aria-label="新标题" [value]="renameText()" (input)="onRenameText($event)">
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeRename()">取消</button>
          <button type="button" class="btn btn--primary" [disabled]="!renameText().trim()" (click)="submitRename()">保存</button>
        </div>
      </scr-modal>
    }
    @if (showDelete()) {
      <scr-modal (closed)="closeDelete()">
        <h2>删除页面</h2>
        <p class="subtle">删除后进入空间回收站，30 天内可恢复。请输入页面标题「{{ store.page().title }}」确认。</p>
        <div class="field">
          <label>页面标题</label>
          <input class="input" aria-label="确认页面标题" [value]="deleteText()" (input)="onDeleteText($event)">
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeDelete()">取消</button>
          <button type="button" class="btn btn--danger-text" [disabled]="deleteText() !== store.page().title" (click)="submitDelete()">删除页面</button>
        </div>
      </scr-modal>
    }
  `,
})
export class PageViewPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  private readonly router = inject(Router);

  readonly moreOpen = signal(false);
  readonly showRename = signal(false);
  readonly showDelete = signal(false);
  readonly renameText = signal('');
  readonly deleteText = signal('');
  readonly commentText = signal('');

  readonly status = computed(() => statusBadge(this.store.page().status));

  get editLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'pages', this.ui.pageId() ?? '', 'edit'];
  }
  get attachmentsLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'pages', this.ui.pageId() ?? '', 'attachments'];
  }

  star(): void {
    this.ui.toast('收藏状态已更新', 'success');
  }
  copyLink(): void {
    this.ui.toast('链接已复制', 'success');
  }
  exportPage(): void {
    this.ui.toast('导出任务已提交', 'success');
  }
  reply(): void {
    this.ui.toast('原型演示：回复');
  }
  openCommentDrawer(): void {
    this.ui.toast('原型演示：在抽屉中查看');
  }

  toggleMore(): void {
    this.moreOpen.update((v) => !v);
  }
  openRename(): void {
    this.moreOpen.set(false);
    this.renameText.set(this.store.page().title);
    this.showRename.set(true);
  }
  closeRename(): void {
    this.showRename.set(false);
  }
  onRenameText(e: Event): void {
    this.renameText.set((e.target as HTMLInputElement).value);
  }
  async submitRename(): Promise<void> {
    const id = this.ui.pageId();
    if (!id) return;
    const ok = await this.store.renamePage(id, this.renameText());
    if (ok) this.closeRename();
  }

  async publishNow(): Promise<void> {
    this.moreOpen.set(false);
    const id = this.ui.pageId();
    if (!id) return;
    await this.store.publishPage(id);
  }

  openDelete(): void {
    this.moreOpen.set(false);
    this.deleteText.set('');
    this.showDelete.set(true);
  }
  closeDelete(): void {
    this.showDelete.set(false);
  }
  onDeleteText(e: Event): void {
    this.deleteText.set((e.target as HTMLInputElement).value);
  }
  async submitDelete(): Promise<void> {
    const id = this.ui.pageId();
    if (!id) return;
    const ok = await this.store.deletePage(id);
    if (ok) {
      this.closeDelete();
      this.router.navigate(['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey()]);
    }
  }

  async toggleResolve(c: CommentRow): Promise<void> {
    const id = this.ui.pageId();
    if (!id) return;
    await this.store.toggleCommentResolved(id, c.id);
  }
  onCommentInput(e: Event): void {
    this.commentText.set((e.target as HTMLTextAreaElement).value);
  }
  async submitComment(): Promise<void> {
    const id = this.ui.pageId();
    if (!id) return;
    const ok = await this.store.addComment(id, this.commentText(), '');
    if (ok) this.commentText.set('');
  }
}

/* ============================================================== P[17] 页面编辑 */
// TODO(api/editor): 接入 TipTap 3.x StarterKit（依赖已安装）；当前编辑区为 contenteditable 演示。
@Component({
  selector: 'scr-page-edit',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, ModalComponent],
  template: `
    <scr-page mode="wide">
      @if (showConflictBanner()) {
        <div class="banner banner--danger banner--sticky">
          <strong>王敏 在 14:12 保存了此页面的新版本</strong><span class="grow"></span>
          <button type="button" class="btn btn--sm" (click)="openConflict()">逐块选择</button>
          <button type="button" class="btn btn--sm" (click)="conflictMine()">以我的为准</button>
          <button type="button" class="btn btn--sm" (click)="conflictTheirs()">以对方为准</button>
        </div>
      }
      @if (showHeadBanner()) {
        <div class="banner banner--warning">王敏 已发布新版本（v8）<span class="grow"></span>
          <button type="button" class="btn btn--sm" (click)="viewDiff()">查看差异</button>
          <button type="button" class="btn btn--sm" (click)="refreshHead()">刷新到最新</button>
        </div>
      }

      <div class="editor-shell"><div class="editor-main">
        <div class="editor-toolbar" role="toolbar" aria-label="格式工具栏"><div class="toolbar-row">
          <div class="toolbar-group">
            <select class="tool-select" aria-label="块类型" (change)="fmt('块类型')">
              <option>正文</option><option>H1</option><option>H2</option><option>H3</option><option>H4</option>
            </select>
          </div>
          <div class="toolbar-group">
            <button type="button" class="tool-btn is-active" (click)="fmt('加粗')" aria-label="加粗">B</button>
            <button type="button" class="tool-btn" (click)="fmt('斜体')" aria-label="斜体"><em>I</em></button>
            <button type="button" class="tool-btn" (click)="fmt('下划线')" aria-label="下划线">U</button>
            <button type="button" class="tool-btn" (click)="fmt('删除线')" aria-label="删除线">S</button>
            <button type="button" class="tool-btn" (click)="fmt('行内代码')" aria-label="行内代码">&lt;/&gt;</button>
            <button type="button" class="tool-btn" (click)="fmt('插入链接')" aria-label="插入链接">链接</button>
          </div>
          <div class="toolbar-group">
            <button type="button" class="tool-btn" (click)="fmt('有序列表')" aria-label="有序列表">1.</button>
            <button type="button" class="tool-btn" (click)="fmt('无序列表')" aria-label="无序列表">•</button>
            <button type="button" class="tool-btn" (click)="fmt('任务列表')" aria-label="任务列表">☑</button>
          </div>
          <div class="toolbar-group">
            <button type="button" class="tool-btn" (click)="fmt('插入图片')" aria-label="插入图片">图</button>
            <button type="button" class="tool-btn" (click)="fmt('插入附件')" aria-label="插入附件">附</button>
            <button type="button" class="tool-btn" (click)="fmt('插入表格')" aria-label="插入表格">表</button>
            <button type="button" class="tool-btn" (click)="fmt('插入代码块')" aria-label="插入代码块">码</button>
            <button type="button" class="tool-btn" (click)="fmt('插入分隔线')" aria-label="插入分隔线">—</button>
            <button type="button" class="tool-btn" (click)="fmt('插入提示框')" aria-label="插入提示框">!</button>
            <button type="button" class="tool-btn" (click)="fmt('插入状态')" aria-label="插入状态">状</button>
            <button type="button" class="tool-btn" (click)="fmt('插入折叠块')" aria-label="插入折叠块">展</button>
            <button type="button" class="tool-btn" (click)="fmt('插入目录')" aria-label="插入目录">录</button>
            <button type="button" class="tool-btn" (click)="fmt('插入页面链接')" aria-label="插入页面链接">页</button>
            <button type="button" class="tool-btn" (click)="fmt('插入 Include')" aria-label="插入 Include">引</button>
          </div>
          <div class="toolbar-group">
            <button type="button" class="tool-btn" (click)="fmt('插入块')" aria-label="插入块">＋</button>
          </div>
          <div class="toolbar-group">
            <button type="button" class="tool-btn" (click)="fmt('撤销')" aria-label="撤销">↶</button>
            <button type="button" class="tool-btn" (click)="fmt('重做')" aria-label="重做">↷</button>
          </div>
          <span class="save-status {{ saveCls() }}" aria-live="polite">
            @switch (ui.saveState()) {
              @case ('saving') { <span class="save-status__spinner" aria-hidden="true"></span> 保存中… }
              @case ('saved') { <span aria-hidden="true">✓ 已保存 14:32</span> }
              @case ('failed') { <span aria-hidden="true">未保存，重试 1/3</span> <button type="button" class="btn btn--sm" (click)="save()">立即重试</button> }
              @case ('conflict') { <span aria-hidden="true">有冲突待处理</span> <button type="button" class="btn btn--sm" (click)="openConflict()">处理冲突</button> }
              @default { <span aria-hidden="true">未保存</span> <button type="button" class="btn btn--sm" (click)="save()">保存</button> }
            }
          </span>
          <button type="button" class="btn btn--sm" (click)="openRename()">重命名</button>
          <button type="button" class="btn btn--sm btn--primary" (click)="publish()">发布</button>
        </div>
        @if (showContext()) {
          <div class="toolbar-row"><strong style="font-size:var(--scr-text-xs)">上下文行</strong>
            <div class="toolbar-group">
              <button type="button" class="tool-btn" (click)="fmt('文字色')">文字色</button>
              <button type="button" class="tool-btn" (click)="fmt('底色')">底色</button>
              <button type="button" class="tool-btn" (click)="fmt('上标')">上标</button>
              <button type="button" class="tool-btn" (click)="fmt('下标')">下标</button>
              <button type="button" class="tool-btn" (click)="fmt('清除格式')">清除格式</button>
            </div>
          </div>
        }</div>

        <div class="editor-doc doc" role="textbox" aria-multiline="true" aria-label="页面正文" contenteditable="true" spellcheck="false" (input)="markDirty()">
          <div class="block"><span class="block__handle" aria-hidden="true">⠿</span><h1>产品需求总览</h1></div>
          <div class="block"><span class="block__handle" aria-hidden="true">⠿</span><h2>背景</h2></div>
          <div class="block"><span class="block__handle" aria-hidden="true">⠿</span><p>本页汇总产品需求的整体范围与优先级，供空间成员对齐。</p></div>
          <div class="block block--anchored"><span class="block__handle" aria-hidden="true">⠿</span><p>覆盖空间与页面管理、块级编辑、评论与权限。发布流程 由单独页面承载。</p></div>
          <div class="block"><span class="block__handle" aria-hidden="true">⠿</span><div class="panel-block">信息：发布前请确认检查清单已完成。</div></div>
          <div class="block"><span class="block__handle" aria-hidden="true">⠿</span><p class="status-block">评审中</p></div>
          <div class="block"><span class="block__handle" aria-hidden="true">⠿</span><div class="toc-block">页面目录（从文档实时求值）：背景 / 范围 / 验收关注点</div></div>
          @if (showConflictBanner()) {
            <div class="block block--conflict"><span class="block__handle" aria-hidden="true">⠿</span><p>对方版本：补充排期说明。</p></div>
          }
        </div>

        <div class="row" style="gap:var(--scr-space-2);margin-top:var(--scr-space-3)">
          <button type="button" class="btn btn--sm" (click)="toggleContext()">{{ showContext() ? '收起上下文行' : '文字色 / 上标等' }}</button>
          <span class="hint">输入后 1.2s 自动保存；与保存状态条同步（saved / conflict / failed）。</span>
        </div>
      </div><aside class="comment-layer" [class.is-open]="commentsOpen()" aria-label="行内评论浮层">
        <div class="row row--between"><strong>行内评论</strong>
          <button type="button" class="btn btn--sm" (click)="toggleComments()">收起</button></div>
        <article class="comment-card">
          <div class="comment-card__head">
            <span class="avatar" title="王敏">王</span><strong>王敏</strong><span class="muted">12 分钟前</span>
          </div>
          <div class="comment-card__body">这里需要补充一下 <span class="mention">&#64;陈静</span> 那边的排期。</div>
        </article>
      </aside></div>
    </scr-page>

    @if (showConflictModal()) {
      <scr-modal [wide]="true" (closed)="closeConflict()">
        <h2>处理保存冲突</h2>
        <p>王敏 在 14:12 保存了新版本。受影响块：2 个。逐块选择处理方式，不会自动合并。</p>
        <div class="card">
          <div class="grant-row"><span class="grow">段落：范围</span>
            <select class="select" style="max-width:160px" aria-label="段落范围处理方式">
              <option value="">未选择</option><option>用我的</option><option>用对方的</option><option>两者都保留</option>
            </select></div>
          <div class="grant-row"><span class="grow">提示框：发布前检查</span>
            <select class="select" style="max-width:160px" aria-label="提示框处理方式">
              <option value="">未选择</option><option>用我的</option><option>用对方的</option><option>两者都保留</option>
            </select></div>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeConflict()">稍后处理（存为冲突副本）</button>
          <button type="button" class="btn btn--primary" (click)="resolveConflict()">按选择保存</button>
        </div>
      </scr-modal>
    }
    @if (showRename()) {
      <scr-modal (closed)="closeRename()">
        <h2>重命名页面</h2>
        <div class="field">
          <label>新标题</label>
          <input class="input" aria-label="新标题" [value]="renameText()" (input)="onRenameText($event)">
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeRename()">取消</button>
          <button type="button" class="btn btn--primary" [disabled]="!renameText().trim()" (click)="submitRename()">保存</button>
        </div>
      </scr-modal>
    }
  `,
})
export class PageEditPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  readonly showConflictBanner = signal(false);
  readonly showHeadBanner = signal(false);
  readonly showContext = signal(false);
  readonly showConflictModal = signal(false);
  readonly showRename = signal(false);
  readonly renameText = signal('');
  readonly commentsOpen = signal(false);

  constructor() {
    // 原型初始保存状态为「未保存」
    this.ui.setSaveState('dirty');
  }

  readonly saveCls = computed(() => {
    switch (this.ui.saveState()) {
      case 'saving': return 'is-saving';
      case 'saved': return 'is-saved';
      case 'failed': return 'is-failed';
      case 'conflict': return 'is-conflict';
      default: return '';
    }
  });

  /**
   * 工具栏格式化：contenteditable 阶段用 execCommand（Chromium 支持）；
   * execCommand 不覆盖的插入类块给出明确提示（TipTap 接入点见 TODO(api/editor)）。
   */
  fmt(label: string): void {
    const el = document.querySelector('.editor-doc') as HTMLElement | null;
    el?.focus();
    const cmd = (c: string, v?: string) => {
      document.execCommand(c, false, v);
      this.markDirty();
    };
    switch (label) {
      case '加粗': return cmd('bold');
      case '斜体': return cmd('italic');
      case '下划线': return cmd('underline');
      case '删除线': return cmd('strikeThrough');
      case '行内代码': return cmd('foreColor', 'inherit');
      case '有序列表': return cmd('insertOrderedList');
      case '无序列表': return cmd('insertUnorderedList');
      case '撤销': return cmd('undo');
      case '重做': return cmd('redo');
      case '清除格式': return cmd('removeFormat');
      case '插入链接': {
        const url = globalThis.prompt('链接地址（URL）');
        if (url) cmd('createLink', url);
        return;
      }
      case '插入分隔线': return cmd('insertHorizontalRule');
      case '正文': case 'H1': case 'H2': case 'H3': case 'H4':
        return cmd('formatBlock', `<${label === '正文' ? 'p' : label.toLowerCase()}>`);
      default:
        this.ui.toast(`「${label}」将在接入 TipTap 后支持（TODO(api/editor)）`);
    }
  }

  /** 编辑输入 → dirty → 1.2s 防抖自动保存（真实调用 store.saveDraft）。 */
  markDirty(): void {
    this.ui.setSaveState('dirty');
    if (this.autoSaveTimer !== null) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => void this.save(), 1200);
  }

  private autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

  /** 保存草稿：调 Store 动作，结果驱动保存状态机；409 → 冲突流程。 */
  async save(): Promise<void> {
    const pageId = this.ui.pageId();
    if (!pageId) return;
    if (this.autoSaveTimer !== null) { clearTimeout(this.autoSaveTimer); this.autoSaveTimer = null; }
    this.ui.setSaveState('saving');
    // TODO(api/editor)：TipTap 接入后传真实块 JSON（{ version, blocks }，02 §3.6），
    // 并在 409 冲突时把 details.blockDiff 渲染进下方冲突弹窗。
    const result = await this.store.saveDraft(pageId, this.store.page().version, []);
    if (result === 'saved') {
      this.ui.setSaveState('saved');
    } else if (result === 'conflict') {
      this.ui.setSaveState('conflict');
      this.showConflictBanner.set(true);
      this.openConflict();
    } else {
      this.ui.setSaveState('failed');
    }
  }

  toggleContext(): void {
    this.showContext.update((v) => !v);
  }
  toggleComments(): void {
    this.commentsOpen.update((v) => !v);
  }

  async publish(): Promise<void> {
    const pageId = this.ui.pageId();
    if (!pageId) return;
    await this.store.publishPage(pageId);
  }

  openConflict(): void {
    this.showConflictModal.set(true);
  }
  closeConflict(): void {
    this.showConflictModal.set(false);
  }
  /** 逐块选择完成后按选择保存（演示：本地 toast，不重放 diff） */
  resolveConflict(): void {
    this.showConflictModal.set(false);
    this.showConflictBanner.set(false);
    this.ui.setSaveState('saved');
    this.ui.toast('已按逐块选择保存，冲突已解决', 'success');
  }
  conflictMine(): void {
    this.showConflictBanner.set(false);
    this.ui.toast('原型演示：以我的为准');
  }
  conflictTheirs(): void {
    this.showConflictBanner.set(false);
    this.ui.toast('原型演示：以对方为准');
  }
  viewDiff(): void {
    this.ui.toast('原型演示：查看差异');
  }
  refreshHead(): void {
    this.showHeadBanner.set(false);
    this.ui.toast('已刷新到最新版本（仅提示，不覆盖正在编辑的内容）', 'success');
  }

  openRename(): void {
    this.renameText.set(this.store.page().title);
    this.showRename.set(true);
  }
  closeRename(): void {
    this.showRename.set(false);
  }
  onRenameText(e: Event): void {
    this.renameText.set((e.target as HTMLInputElement).value);
  }
  async submitRename(): Promise<void> {
    const pageId = this.ui.pageId();
    if (!pageId) return;
    const ok = await this.store.renamePage(pageId, this.renameText());
    if (ok) this.closeRename();
  }
}

/* ============================================================== P[18] 版本历史 */
@Component({
  selector: 'scr-page-history',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BadgeComponent, PageComponent, StateViewComponent, ModalComponent, BannerComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>版本历史</h1>
        </div><div class="page-header__actions">
          <a class="btn" [routerLink]="viewLink">返回页面</a>
        </div></div>
        <p class="subtle mt-2">自动保存不产生版本，列表中不含分钟级自动保存记录。</p>
      </header>
      <scr-banner kind="info">版本备注不超过 200 字；回滚需要 Edit 权，无权限时不显示回滚入口。</scr-banner>
      @if (store.sliceState('versions') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('versions') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('versions')?.message ?? ''" />
      } @else if (!store.versions().length) {
        <scr-state kind="empty" title="暂无版本记录" message="发布页面后会产生第一个版本。" />
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>版本</th><th>编辑者</th><th>发布时间</th><th>版本备注</th><th class="num">字数变化</th><th>操作</th></tr></thead>
          <tbody>
            @for (v of store.versions(); track v.v) {
              <tr>
                <td><span class="mono">v{{ v.v }}</span>@if (v.current) { <scr-badge text="当前" kind="published" /> }</td>
                <td><span class="avatar" [attr.title]="v.author">{{ v.author.slice(0, 1) }}</span> {{ v.author }}</td>
                <td><span class="mono" title="3 分钟前">{{ v.date }}</span></td>
                <td>{{ v.note || '—' }}</td>
                <td class="num"><span [style.color]="deltaColor(v.delta)">{{ v.delta }}</span></td>
                <td>
                  <a class="btn btn--sm" [routerLink]="compareLink">查看</a>
                  <a class="btn btn--sm" [routerLink]="compareLink">与当前对比</a>
                  <button type="button" class="btn btn--sm" (click)="openRollback(v.v)">回滚</button>
                </td>
              </tr>
            }
          </tbody>
        </table></div>
      }
      <div class="row mt-4"><button type="button" class="btn" (click)="loadMore()">加载更多</button></div>
    </scr-page>

    @if (showRollback()) {
      <scr-modal (closed)="closeRollback()">
        <h2>回滚到 v{{ rollbackTarget() }}</h2>
        <div class="field">
          <label>回滚备注</label>
          <input class="input" aria-label="回滚备注" placeholder="说明回滚原因" [value]="rollbackNote()" (input)="onRollbackNote($event)">
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeRollback()">取消</button>
          <button type="button" class="btn btn--primary" [disabled]="!rollbackNote().trim()" (click)="submitRollback()">提交回滚</button>
        </div>
      </scr-modal>
    }
  `,
})
export class PageHistoryPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  readonly showRollback = signal(false);
  readonly rollbackTarget = signal(0);
  readonly rollbackNote = signal('');

  get viewLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'pages', this.ui.pageId() ?? ''];
  }
  get compareLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'pages', this.ui.pageId() ?? '', 'history', 'compare'];
  }

  deltaColor(delta: string): string {
    if (delta.indexOf('+') === 0) return 'var(--scr-success)';
    if (delta.indexOf('−') === 0) return 'var(--scr-danger)';
    return 'var(--scr-text-3)';
  }

  openRollback(v: number): void {
    this.rollbackTarget.set(v);
    this.rollbackNote.set('');
    this.showRollback.set(true);
  }
  closeRollback(): void {
    this.showRollback.set(false);
  }
  onRollbackNote(e: Event): void {
    this.rollbackNote.set((e.target as HTMLInputElement).value);
  }
  submitRollback(): void {
    this.ui.toast('回滚请求已提交（需填备注）', 'success');
    this.showRollback.set(false);
  }
  loadMore(): void {
    this.ui.toast('原型演示：加载更多');
  }
}

/* ============================================================== P[19] 版本对比 */
// 保留静态对比演示：diff 格子为演示数据（原型 P[19] 即静态演示，无后端契约）。
@Component({
  selector: 'scr-page-compare',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BadgeComponent, PageComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>版本对比</h1>
        </div><div class="page-header__actions">
          <button type="button" class="btn btn--primary" (click)="rollback()">回滚到此版本</button>
          <a class="btn" [routerLink]="historyLink">返回历史</a>
        </div></div>
        <p class="subtle mt-2"><span class="mono">?from=v1&amp;to=v3</span> · 按块级 diff，未修改块同高对齐。</p>
      </header>
      <div class="row mb-4">
        <label class="checkbox"><input type="checkbox" [checked]="onlyChanges()" (change)="onOnlyChanges($event)"> 只看变更</label>
        <span class="grow"></span>
        <button type="button" class="btn btn--sm" (click)="swapVersions()">⇄ 交换版本</button>
      </div>
      <div class="diff-grid">
        @for (cell of visibleCells(); track $index) {
          <div class="{{ cell.cls }}">{{ cell.text }}@if (cell.badge) { <scr-badge [text]="cell.badge" kind="accent" /> }</div>
        }
      </div>
      <div class="progress-note mt-2">超过 200 块时默认全部折叠，只展开变更块；&lt;1200px 切换为上下堆叠。</div>
    </scr-page>
  `,
})
export class PageComparePage {
  readonly ui = inject(UiState);

  readonly onlyChanges = signal(false);

  readonly cells: { text: string; cls: string; badge?: string }[] = [
    { text: 'v1 · 王敏 · 11-28 10:12', cls: 'diff-head' },
    { text: 'v3 · 李四 · 12-01 16:40', cls: 'diff-head' },
    { text: '段落（未修改）', cls: '' },
    { text: '段落（未修改）', cls: '' },
    { text: '…（未修改 4 段）', cls: 'diff-fold' },
    { text: '…（未修改 4 段）', cls: 'diff-fold' },
    { text: '段落（修改）· 删除线', cls: 'diff-del' },
    { text: '段落（修改）· 新增', cls: 'diff-add' },
    { text: '段落（删除）', cls: 'diff-del' },
    { text: '', cls: '' },
    { text: '', cls: '' },
    { text: '段落（新增）', cls: 'diff-add' },
    { text: '[图片块]', cls: '' },
    { text: '[图片块]', cls: '', badge: '已替换' },
  ];

  readonly visibleCells = computed(() =>
    this.onlyChanges()
      ? this.cells.filter((c) => c.cls === 'diff-head' || c.cls === 'diff-del' || c.cls === 'diff-add' || c.badge)
      : this.cells,
  );

  get historyLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'pages', this.ui.pageId() ?? '', 'history'];
  }

  onOnlyChanges(e: Event): void {
    this.onlyChanges.set((e.target as HTMLInputElement).checked);
  }
  swapVersions(): void {
    this.ui.toast('原型演示：⇄ 交换版本');
  }
  rollback(): void {
    this.ui.toast('原型演示：回滚到此版本');
  }
}

/* ============================================================== P[20] 附件管理 */
@Component({
  selector: 'scr-attachments',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>附件管理</h1>
        </div><div class="page-header__actions">
          <a class="btn" [routerLink]="viewLink">返回页面</a>
        </div></div>
        <p class="subtle mt-2">「{{ store.page().title }}」· 共 {{ store.attachments().length }} 个附件</p>
      </header>

      <input #fileInput type="file" hidden aria-label="选择要上传的文件" (change)="onFiles($event)">
      <div class="dropzone" role="button" tabindex="0" aria-label="上传附件"
        (click)="fileInput.click()" (keydown.enter)="fileInput.click()"
        (dragover)="$event.preventDefault()" (drop)="$event.preventDefault(); onDrop($event)">
        拖拽文件到此处，或点击选择文件<br>
        <span class="progress-note">单文件超过 10MB 走分片上传并显示进度</span>
      </div>

      <section class="mt-8"><div class="section-head"><h2>文件列表</h2></div>
        @if (store.sliceState('attachments') === 'loading') {
          <scr-state kind="loading" />
        } @else if (store.sliceState('attachments') === 'error') {
          <scr-state kind="error" [message]="store.sliceError('attachments')?.message ?? ''" />
        } @else if (!store.attachments().length) {
          <scr-state kind="empty" title="暂无附件" message="拖拽或点击上方上传区添加第一个附件。" />
        } @else {
          <div class="table-wrap"><table>
            <thead><tr><th>文件名</th><th>类型</th><th class="num">大小</th><th>上传人</th><th>时间</th><th>版本</th><th>引用位置</th><th>操作</th></tr></thead>
            <tbody>
              @for (f of store.attachments(); track f.id) {
                <tr>
                  <td><span aria-hidden="true">▣</span> {{ f.name }}</td>
                  <td>{{ f.type }}</td>
                  <td class="num">{{ f.size }}</td>
                  <td>{{ f.by }}</td>
                  <td>{{ f.time }}</td>
                  <td><span class="mono">{{ f.version }}</span></td>
                  <td>{{ f.refs }} 处</td>
                  <td>
                    <button type="button" class="btn btn--sm" (click)="download()">下载</button>
                    <button type="button" class="btn btn--sm" (click)="viewRefs()">查看引用</button>
                    <button type="button" class="btn btn--sm btn--danger-text" (click)="removeAttachment(f.id)">删除</button>
                  </td>
                </tr>
              }
            </tbody>
          </table></div>
        }
      </section>
    </scr-page>
  `,
})
export class AttachmentsPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  get viewLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'pages', this.ui.pageId() ?? ''];
  }

  onFiles(e: Event): void {
    const input = e.target as HTMLInputElement;
    this.uploadFiles(input.files);
    input.value = '';
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.uploadFiles(e.dataTransfer?.files);
  }

  private uploadFiles(files: FileList | null | undefined): void {
    const pageId = this.ui.pageId();
    if (!pageId || !files) return;
    for (const f of Array.from(files)) {
      void this.store.uploadAttachment(pageId, {
        name: f.name,
        sizeLabel: sizeLabel(f.size),
        type: detectType(f.name),
      });
    }
  }

  download(): void {
    this.ui.toast('原型演示：下载');
  }
  viewRefs(): void {
    this.ui.toast('原型演示：查看引用');
  }
  async removeAttachment(attachmentId: string): Promise<void> {
    const pageId = this.ui.pageId();
    if (!pageId) return;
    await this.store.deleteAttachment(pageId, attachmentId);
  }
}

/* ============================================================== P[21] 页面权限 */
@Component({
  selector: 'scr-page-restrictions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, PageComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header page-header--compact">
        <div class="page-header__top"><div>
          <h1>页面权限</h1>
        </div><div class="page-header__actions">
          <a class="btn" [routerLink]="viewLink">返回页面</a>
        </div></div>
      </header>
      <div class="card" style="max-width:860px">
        <div class="banner banner--info">本页限制继承自父页面，只能进一步收紧。</div>
        @if (selfLocked()) {
          <div class="banner banner--danger">你将自己失去编辑权，请调整后再保存</div>
        }
        @if (store.sliceState('members') === 'loading') {
          <scr-state kind="loading" />
        } @else if (store.sliceState('members') === 'error') {
          <scr-state kind="error" [message]="store.sliceError('members')?.message ?? ''" />
        } @else if (!store.members().length) {
          <scr-state kind="empty" title="暂无成员" message="组织成员会出现在这里。" />
        } @else {
          <h3>查看限制</h3>
          <div class="grant-row"><span class="badge badge--neutral">●</span><span class="grow">空间默认（所有成员可查看）</span><span class="badge badge--source">继承自空间</span></div>
          @for (m of store.members(); track m.userId) {
            <div class="grant-row"><span class="badge badge--neutral">●</span><span class="grow">{{ m.name }}</span><span class="badge badge--source">本页设置</span>
              <button type="button" class="icon-btn" aria-label="移除授权" (click)="removeGrant()"><scr-icon name="close" /></button></div>
          }
          <button type="button" class="btn btn--sm mt-2" (click)="addGrant('可查看')">＋ 添加可查看的用户或组</button>

          <h3 class="mt-8">编辑限制</h3>
          @for (m of store.members(); track m.userId) {
            <div class="grant-row">
              <label class="checkbox"><input type="checkbox" [checked]="isEditGranted(m)" (change)="onEditToggle(m, $event)"></label>
              <span class="grow">{{ m.name }}@if (m.name === store.me().name) { （自己） }</span><span class="badge badge--source">本页设置</span>
            </div>
          }
          <button type="button" class="btn btn--sm mt-2" (click)="addGrant('可编辑')">＋ 添加可编辑的用户或组</button>
        }

        <div class="banner banner--warning mt-8">继承关系提示：父页面「产品规范」设置了更严格的限制，子页面无法放宽。</div>
        <div class="row mt-6"><span class="grow"></span>
          <a class="btn" [routerLink]="viewLink">取消</a>
          <button type="button" class="btn btn--primary" [disabled]="selfLocked()" (click)="save()">保存</button>
        </div>
      </div>
    </scr-page>
  `,
})
export class PageRestrictionsPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  readonly selfCanEdit = signal(true);
  readonly editGrants = signal<Set<string>>(new Set());
  readonly selfLocked = computed(() => !this.selfCanEdit());

  constructor() {
    // 默认所有成员可编辑（含自己；自己那行走 selfCanEdit 信号）
    this.editGrants.set(new Set(this.store.members().map((m) => m.userId)));
  }

  get viewLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'pages', this.ui.pageId() ?? ''];
  }

  isSelf(m: MemberRow): boolean {
    return m.name === this.store.me().name;
  }
  isEditGranted(m: MemberRow): boolean {
    return this.isSelf(m) ? this.selfCanEdit() : this.editGrants().has(m.userId);
  }
  onEditToggle(m: MemberRow, e: Event): void {
    const checked = (e.target as HTMLInputElement).checked;
    if (this.isSelf(m)) {
      this.selfCanEdit.set(checked);
    } else {
      this.editGrants.update((set) => {
        const next = new Set(set);
        if (checked) next.add(m.userId);
        else next.delete(m.userId);
        return next;
      });
    }
  }
  removeGrant(): void {
    this.ui.toast('已移除该授权，保存后生效', 'success');
  }
  addGrant(kind: string): void {
    this.ui.toast('原型演示：添加' + kind + '的用户或组');
  }
  save(): void {
    if (this.selfLocked()) {
      this.ui.toast('你将自己失去编辑权，请调整后再保存', 'error');
      return;
    }
    this.ui.toast('权限变更已提交（PUT /pages/{id}/permissions）', 'success');
  }
}

/* ============================================================== P[22] 空间权限 */
interface PermRow {
  label: string;
  sub?: string;
  checks: boolean[];
  disabled: boolean;
  badgeText: string;
  badgeKind: string;
}

@Component({
  selector: 'scr-space-permissions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BadgeComponent, PageComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header page-header--compact">
        <div class="page-header__top"><div>
          <h1>空间权限</h1>
        </div><div class="page-header__actions">
          <a class="btn" [routerLink]="homeLink">返回空间</a>
        </div></div>
        <p class="subtle mt-2">主体 × 动作矩阵。组织 Admin 不自动获得空间 Manage。</p>
      </header>
      <div class="banner banner--warning">关闭全部成员的查看权即「私密空间」：除显式授权成员外，所有人都无法查看本空间。</div>
      @if (store.sliceState('members') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('members') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('members')?.message ?? ''" />
      } @else if (!store.members().length) {
        <scr-state kind="empty" title="暂无成员" message="组织成员会出现在这里。" />
      } @else {
        <div class="table-wrap"><table class="matrix">
          <thead><tr><th>主体</th><th style="text-align:center">查看</th><th style="text-align:center">编辑</th><th style="text-align:center">评论</th><th style="text-align:center">管理</th><th>来源</th></tr></thead>
          <tbody>
            @for (row of rows(); track row.label; let i = $index) {
              <tr>
                <td>{{ row.label }}@if (row.sub) { <span class="mono subtle" style="font-size:var(--scr-text-xs)">{{ row.sub }}</span> }</td>
                @for (c of row.checks; track $index; let j = $index) {
                  <td><label class="checkbox"><input type="checkbox" [checked]="c" [disabled]="row.disabled" (change)="toggle(i, j)"></label></td>
                }
                <td><scr-badge [text]="row.badgeText" [kind]="row.badgeKind" /></td>
              </tr>
            }
          </tbody>
        </table></div>
        <p class="subtle mt-2">all-members（全部成员）是空间权限基线：其他主体都在此基线上叠加授权；系统组行只读、不可修改。</p>
      }
      <div class="mt-4"><button type="button" class="btn btn--sm" (click)="addGrant()">＋ 添加成员或组</button></div>
      <div class="sticky-save"><span>有未保存的变更</span>
        <button type="button" class="btn btn--primary" (click)="save()">保存变更（2）</button>
      </div>
    </scr-page>
  `,
})
export class SpacePermissionsPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  readonly rows = signal<PermRow[]>([]);

  constructor() {
    // 矩阵主体：系统组（固定）+ 组织成员（读 store.members()）
    this.rows.set([
      { label: '全部成员', sub: 'all-members', checks: [true, false, true, false], disabled: true, badgeText: '系统组·只读', badgeKind: 'outline' },
      ...this.store.members().map((m) => ({
        label: m.name, sub: m.email, checks: [true, m.role === 'Admin', true, false],
        disabled: false, badgeText: '本空间设置', badgeKind: 'source',
      })),
      { label: 'org-admins', sub: '系统组', checks: [true, false, false, false], disabled: true, badgeText: '系统组·只读', badgeKind: 'outline' },
    ]);
  }

  get homeLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey()];
  }

  toggle(rowIdx: number, colIdx: number): void {
    this.rows.update((list) =>
      list.map((r, ri) =>
        ri !== rowIdx || r.disabled
          ? r
          : { ...r, checks: r.checks.map((c, ci) => (ci === colIdx ? !c : c)) },
      ),
    );
  }

  addGrant(): void {
    this.ui.toast('原型演示：添加成员或组');
  }
  save(): void {
    this.ui.toast('权限已更新，对相关成员立即生效', 'success');
  }
}

/* ============================================================== P[23] 空间设置 */
@Component({
  selector: 'scr-space-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BadgeComponent, PageComponent, ModalComponent],
  template: `
    <scr-page>
      <header class="page-header page-header--compact">
        <div class="page-header__top"><div>
          <h1>空间设置</h1>
        </div><div class="page-header__actions">
          <a class="btn" [routerLink]="homeLink">返回空间</a>
        </div></div>
      </header>
      <div class="row mb-4"><span class="segmented">
        <button type="button" [class.is-active]="active() === '基本信息'" (click)="active.set('基本信息')">基本信息</button>
        <button type="button" [class.is-active]="active() === '归档'" (click)="active.set('归档')">归档</button>
        <button type="button" [class.is-active]="active() === '删除'" (click)="active.set('删除')">删除</button>
      </span></div>

      <div class="card" style="max-width:680px">
        <div class="field">
          <label>空间名称</label>
          <input class="input" value="{{ ui.spaceName() }}" aria-label="空间名称">
        </div>
        <div class="field">
          <label>空间标识 spaceKey</label>
          <input class="input mono" value="{{ ui.spaceKey() }}" disabled aria-label="空间标识">
          <span class="hint">创建后不可修改</span>
        </div>
        <div class="field">
          <label>描述</label>
          <textarea class="textarea" aria-label="描述">产品需求、设计决策与发布规范</textarea>
        </div>
        <button type="button" class="btn btn--primary" (click)="save()">保存更改</button>
      </div>

      <section class="mt-8"><div class="section-head"><h2>默认空间</h2></div>
        <div class="card" style="max-width:680px"><div class="row row--between">
          <div>
            <strong>{{ isDefault() ? '这是本组织的默认空间' : '设为默认空间' }}</strong>
            <div class="subtle">默认空间决定新成员与登录后的落点；默认空间不可删除，需先把默认标记转移到其他空间。</div>
          </div>
          @if (isDefault()) {
            <scr-badge text="默认空间" kind="accent" />
          } @else {
            <button type="button" class="btn btn--sm" (click)="setDefault()">设为默认空间</button>
          }
        </div></div>
      </section>

      <section class="mt-8"><div class="section-head"><h2>危险操作</h2></div>
        <div class="card" style="max-width:680px">
          <div class="row row--between">
            <div><strong>归档空间</strong><div class="subtle">归档后空间只读，可从归档视图查看。</div></div>
            <button type="button" class="btn" (click)="archiveSpace()">归档空间</button>
          </div>
          <div class="popover__sep"></div>
          <div class="row row--between">
            <div><strong>删除空间</strong><div class="subtle">删除后进入组织回收站，30 天内可恢复。</div></div>
            <button type="button" class="btn btn--danger-text" [disabled]="isDefault()" (click)="openDelete()">
              {{ isDefault() ? '默认空间不可删除' : '删除此空间' }}
            </button>
          </div>
        </div>
      </section>
    </scr-page>

    @if (showDelete()) {
      <scr-modal (closed)="closeDelete()">
        <h2>删除空间</h2>
        <p class="subtle">删除后进入组织回收站，30 天内可恢复。请输入空间名称「{{ ui.spaceName() }}」确认。</p>
        <div class="field">
          <label>空间名称</label>
          <input class="input" aria-label="确认空间名称" [value]="deleteText()" (input)="onDeleteText($event)">
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeDelete()">取消</button>
          <button type="button" class="btn btn--danger-text" [disabled]="deleteText() !== ui.spaceName()" (click)="submitDelete()">删除空间</button>
        </div>
      </scr-modal>
    }
  `,
})
export class SpaceSettingsPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  private readonly router = inject(Router);

  readonly active = signal('基本信息');
  readonly showDelete = signal(false);
  readonly deleteText = signal('');

  /** 从 store.orgs() 读取（signal 驱动，setDefaultSpace 后徽标立即更新） */
  readonly isDefault = computed(() => {
    const org = this.store.orgs().find((o) => o.orgKey === this.ui.orgKey());
    return !!org?.defaultSpaceKey && org.defaultSpaceKey === this.ui.spaceKey();
  });

  get homeLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey()];
  }

  save(): void {
    this.ui.toast('原型演示：保存更改');
  }
  async setDefault(): Promise<void> {
    await this.store.setDefaultSpace(this.ui.spaceKey());
  }
  archiveSpace(): void {
    this.ui.toast('原型演示：归档空间');
  }
  openDelete(): void {
    if (this.isDefault()) return;
    this.deleteText.set('');
    this.showDelete.set(true);
  }
  closeDelete(): void {
    this.showDelete.set(false);
  }
  onDeleteText(e: Event): void {
    this.deleteText.set((e.target as HTMLInputElement).value);
  }
  async submitDelete(): Promise<void> {
    const ok = await this.store.deleteSpace(this.ui.spaceKey());
    if (ok) {
      this.closeDelete();
      this.router.navigate(['/o', this.ui.orgKey(), 'spaces']);
    }
  }
}

/* ============================================================== P[24] 空间模板库 */
@Component({
  selector: 'scr-space-templates',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BadgeComponent, PageComponent],
  template: `
    <scr-page>
      <header class="page-header page-header--compact">
        <div class="page-header__top"><div>
          <h1>空间模板库</h1>
        </div><div class="page-header__actions">
          <button type="button" class="btn btn--primary" (click)="saveAsTemplate()">另存为模板</button>
          <a class="btn" [routerLink]="homeLink">返回空间</a>
        </div></div>
      </header>
      <div class="grid grid--3">
        @for (t of cards(); track t.name) {
          <div class="card">
            <div class="row row--between"><strong>{{ t.name }}</strong><scr-badge [text]="t.group" /></div>
            <p class="card__desc mt-2">{{ t.desc }}</p>
            <div class="mt-4"><button type="button" class="btn btn--sm" (click)="useTemplate()">使用模板</button></div>
          </div>
        }
      </div>
    </scr-page>
  `,
})
export class SpaceTemplatesPage {
  readonly ui = inject(UiState);
  readonly data = inject(DemoData);

  readonly cards = computed(() =>
    this.data.templates.filter((t) => t.group === '空间模板' || t.group === '系统模板'),
  );

  get homeLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey()];
  }

  useTemplate(): void {
    this.ui.toast('原型演示：使用模板');
  }
  saveAsTemplate(): void {
    this.ui.toast('原型演示：另存为模板');
  }
}

/* ============================================================== P[25] 空间回收站 */
@Component({
  selector: 'scr-space-trash',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, StateViewComponent, ModalComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>空间回收站</h1>
        </div><div class="page-header__actions">
          <a class="btn" [routerLink]="homeLink">返回空间</a>
        </div></div>
        <p class="subtle mt-2">删除的内容保留 30 天，到期后自动清除。</p>
      </header>
      @if (store.sliceState('trash') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('trash') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('trash')?.message ?? ''" />
      } @else if (!store.trash().length) {
        <scr-state kind="empty" title="回收站是空的" message="删除的页面与空间会在这里保留 30 天。" />
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>标题</th><th>类型</th><th>删除人</th><th>删除时间</th><th class="num">剩余天数</th><th>原路径</th><th>操作</th></tr></thead>
          <tbody>
            @for (t of store.trash(); track t.id) {
              <tr>
                <td>{{ t.title }}</td>
                <td>{{ t.type }}</td>
                <td>{{ t.by }}</td>
                <td>{{ t.time }}</td>
                <td class="num"><span class="num">{{ t.days }}</span></td>
                <td><span class="subtle">{{ t.path }}</span></td>
                <td>
                  <button type="button" class="btn btn--sm" (click)="restore(t.id)">恢复</button>
                  <button type="button" class="btn btn--sm btn--danger-text" (click)="openPurge(t)">永久删除</button>
                </td>
              </tr>
            }
          </tbody>
        </table></div>
      }
    </scr-page>

    @if (purgeTarget(); as t) {
      <scr-modal (closed)="closePurge()">
        <h2>永久删除</h2>
        <p class="subtle">「{{ t.title }}」将被彻底删除，不可恢复。请输入标题「{{ t.title }}」确认。</p>
        <div class="field">
          <label>标题</label>
          <input class="input" aria-label="确认标题" [value]="purgeText()" (input)="onPurgeText($event)">
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closePurge()">取消</button>
          <button type="button" class="btn btn--danger-text" [disabled]="purgeText() !== t.title" (click)="submitPurge()">永久删除</button>
        </div>
      </scr-modal>
    }
  `,
})
export class SpaceTrashPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  readonly purgeTarget = signal<TrashRow | null>(null);
  readonly purgeText = signal('');

  get homeLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey()];
  }

  async restore(itemId: string): Promise<void> {
    await this.store.restoreTrashItem(itemId);
  }
  openPurge(t: TrashRow): void {
    this.purgeTarget.set(t);
    this.purgeText.set('');
  }
  closePurge(): void {
    this.purgeTarget.set(null);
  }
  onPurgeText(e: Event): void {
    this.purgeText.set((e.target as HTMLInputElement).value);
  }
  async submitPurge(): Promise<void> {
    const t = this.purgeTarget();
    if (!t) return;
    const ok = await this.store.purgeTrashItem(t.id);
    if (ok) this.closePurge();
  }
}

/* ============================================================== P[26] 空间归档视图 */
@Component({
  selector: 'scr-space-archive',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>空间归档视图</h1>
        </div><div class="page-header__actions">
          <a class="btn" [routerLink]="homeLink">返回空间</a>
        </div></div>
        <p class="subtle mt-2">归档是空间级动作，页面不单独归档。</p>
      </header>
      <div class="banner banner--info">定稿口径：使用 02 v2.1 已定义的 tree?includeArchived=true 读取归档页面。</div>
      <label class="checkbox mb-4"><input type="checkbox" checked> 包含归档</label>
      @if (store.sliceState('spaces') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('spaces') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('spaces')?.message ?? ''" />
      } @else if (!archived().length) {
        <scr-state kind="empty" title="暂无归档空间" message="在空间设置中归档后，空间会出现在这里。" />
      } @else {
        <div class="card">
          @for (s of archived(); track s.spaceKey) {
            <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
              <div>
                <div><a [routerLink]="spaceLink(s.spaceKey)">{{ s.name }}</a></div>
                <div class="subtle" style="font-size:var(--scr-text-xs)">归档于 {{ s.updated }}</div>
              </div>
            </div>
          }
        </div>
      }
    </scr-page>
  `,
})
export class SpaceArchivePage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  /** 归档空间从 store.spaces() 过滤（archived 标记） */
  readonly archived = computed(() => this.store.spaces().filter((s) => s.archived));

  get homeLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey()];
  }
  spaceLink(spaceKey: string): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', spaceKey];
  }
}

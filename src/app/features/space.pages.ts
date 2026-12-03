/* =============================================================================
 * 空间与页面（#13–#26）—— 对应原型 js/pages.js 的 P[13]…P[26]。
 * 文案与结构逐字对齐原型；样式类取自全局 styles.scss（与原型 app.css 同源）。
 *
 * 数据层：页面一律读 AppStore 信号 + 调 AppStore 动作
 *（成功/失败 toast 由 Store 统一给出，页面不重复提示、不手改数组）；
 * 列表用 sliceState()/sliceError() 呈现 loading / error / empty 三态。
 * // TODO(api/editor): 图片/附件 live 模式接入附件上传流程（POST /attachments）
 * ============================================================================= */
import { ChangeDetectionStrategy, Component, computed, inject, signal, AfterViewInit, DestroyRef, ElementRef, viewChild} from '@angular/core';
import { Editor, Node, Mark, mergeAttributes } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { Link } from '@tiptap/extension-link';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import { Image as TipTapImage } from '@tiptap/extension-image';
import { TextAlign } from '@tiptap/extension-text-align';
import { TextStyle, Color, FontFamily, FontSize } from '@tiptap/extension-text-style';
import { Highlight } from '@tiptap/extension-highlight';
import { Subscript } from '@tiptap/extension-subscript';
import { Superscript } from '@tiptap/extension-superscript';
import { Router, RouterLink } from '@angular/router';
import { AppStore, uuid } from '../core/store/app-store.service';
import { DemoData } from '../core/demo-data';
import type { CommentRow, MemberRow, SpaceRow, TrashRow, TreeNode } from '../core/demo-data';
import { UiState } from '../core/ui-state.service';
import {
  BadgeComponent,
  BannerComponent,
  IconComponent,
  LightboxComponent,
  ModalComponent,
  PageComponent,
  StateViewComponent,
} from '../shared/ui';

/* ---------------------------------------------------------------- 通用辅助 */

/** 状态徽标映射（无评审/审批流程：草稿 → 已发布 / 已废弃，发布即新建版本） */
function statusBadge(status: string): { text: string; kind: string } {
  const map: Record<string, [string, string]> = {
    draft: ['草稿', 'neutral'],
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
/* 查看页：唯一的行内评论入口（编辑器内不添加评论）。
 * 行内评论：选中正文文字 → 浮动「添加评论」按钮 → 评论弹窗（@提及成员可选）
 *   → 锚点 span[data-comment-id] 黄底高亮 → 侧栏/抽屉卡片（显示锚定引文）→
 *   点击卡片滚动定位并闪烁高亮；评论不区分已解决、不提供复制链接（按需求移除）。
 * 页面级评论：升级为 composer（头像 + 多行输入 + @提及成员选择 + Ctrl+Enter 发送）。
 * 图片：正文内直接浏览，点击进入全屏 lightbox（scr-lightbox）；
 *   文件一律 download 链接，不提供在线浏览。附件管理页已移除（附件只随正文插入）。
 * 状态机简化：无评审/审批/流程，发布即产生新版本。 */
@Component({
  selector: 'scr-page-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BadgeComponent, PageComponent, StateViewComponent, ModalComponent, LightboxComponent],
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
          <button type="button" class="btn" (click)="exportPage()">导出本页</button>
          <button type="button" class="btn" (click)="openCommentDrawer()">行内评论（{{ inlineComments().length }}）</button>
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
        <div class="editor-doc-wrap">
        <div class="doc" #docHost (mouseup)="onDocMouseup()" (click)="onDocClick($event)">
          <h2>背景</h2><p>本页汇总产品需求的整体范围与优先级，供空间成员对齐。所有术语按术语表使用。</p>
          <h2>范围</h2><p>覆盖空间与页面管理、块级编辑、评论与权限。<span class="scr-comment-anchor" data-comment-id="c1">发布流程</span> 由单独页面承载。</p>
          <p class="panel-block">信息：本页已发布，内容为最新版本。</p>
          <h3>验收关注点</h3><ol><li>权限判定只来自服务端授权。</li><li>块级评论锚点依赖稳定 blockId。</li><li>搜索结果计数来自服务端 totalCount。</li></ol>
          <figure class="doc-figure">
            <img src="data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 240'%3E%3Crect width='640' height='240' fill='%23f4f6fa'/%3E%3Crect x='40' y='40' width='120' height='60' rx='8' fill='%235b8ec9'/%3E%3Ctext x='100' y='76' font-size='16' fill='%23fff' text-anchor='middle'%3E客户端%3C/text%3E%3Crect x='260' y='40' width='120' height='60' rx='8' fill='%235b8ec9'/%3E%3Ctext x='320' y='76' font-size='16' fill='%23fff' text-anchor='middle'%3E网关%3C/text%3E%3Crect x='480' y='40' width='120' height='60' rx='8' fill='%235b8ec9'/%3E%3Ctext x='540' y='76' font-size='16' fill='%23fff' text-anchor='middle'%3E服务端%3C/text%3E%3Cpath d='M160 70h100M380 70h100' stroke='%236b7280' stroke-width='2'/%3E%3Crect x='40' y='150' width='240' height='50' rx='8' fill='%23e2e8f0'/%3E%3Ctext x='160' y='180' font-size='15' fill='%23374151' text-anchor='middle'%3EPostgreSQL 分库%3C/text%3E%3Crect x='360' y='150' width='240' height='50' rx='8' fill='%23e2e8f0'/%3E%3Ctext x='480' y='180' font-size='15' fill='%23374151' text-anchor='middle'%3E对象存储（附件）%3C/text%3E%3C/svg%3E"
              alt="系统架构示意图" width="640" height="240" (click)="openLightbox($event)" />
            <figcaption>图 1 · 系统架构示意（点击图片可全屏浏览）</figcaption>
          </figure>
          <blockquote>页面标题不进入 URL；重命名不会导致链接失效。</blockquote>
          <p>部署包示例：<a href="data:text/plain;charset=utf-8,Scrinalis%20%E9%83%A8%E7%BD%B2%E8%AF%B4%E6%98%8E%E6%BC%94%E7%A4%BA%E6%96%87%E4%BB%B6" download="部署说明-演示.txt" class="doc-file-link">部署说明-演示.txt</a>（点击直接下载）</p>
        </div>
        <!-- 选区浮动按钮：紧贴选区上方（鼠标附近），查看态选中文字后出现 -->
        @if (viewBubble(); as b) {
          <div class="editor-bubble" [style.top.px]="b.top" [style.left.px]="b.left">
            <button type="button" class="btn btn--sm btn--primary" (click)="addInlineComment()">添加评论</button>
          </div>
        }
        </div>

        <section class="mt-8"><div class="section-head"><h2>页面级评论</h2></div>
          <div class="card">
            @if (store.sliceState('comments') === 'loading') {
              <scr-state kind="loading" />
            } @else if (store.sliceState('comments') === 'error') {
              <scr-state kind="error" [message]="store.sliceError('comments')?.message ?? ''" />
            } @else if (!pageLevelComments().length) {
              <scr-state kind="empty" title="还没有评论" message="在下方输入框发表第一条评论。" />
            } @else {
              @for (c of pageLevelComments(); track c.id) {
                <article class="comment-card" role="article" [attr.aria-label]="c.author + ' 的评论'">
                  <div class="comment-card__head">
                    <span class="avatar" [attr.title]="c.author">{{ c.initial }}</span>
                    <strong>{{ c.author }}</strong><span class="muted">{{ c.time }}</span>
                    <span class="grow"></span>
                    @if (canDelete(c)) {
                      <button type="button" class="icon-btn" aria-label="删除评论" title="删除评论" (click)="deleteComment(c, $event)">🗑</button>
                    }
                  </div>
                  <div class="comment-card__body">{{ c.body }}</div>
                </article>
              }
            }
            <!-- 评论 composer：头像 + 多行输入 + @提及成员 + Ctrl+Enter 发送 -->
            <div class="comment-composer mt-4">
              <span class="avatar" [attr.title]="store.me().name">{{ store.me().initial }}</span>
              <div class="composer-main">
                <textarea #composerBox class="composer-input" rows="3" placeholder="写下评论，Ctrl+Enter 发送"
                  aria-label="评论输入框" [value]="commentText()"
                  (input)="onCommentInput($event)" (keydown.control.enter)="submitComment()"></textarea>
                <div class="composer-toolbar">
                  <span class="toolbar-pop-wrap">
                    <button type="button" class="btn btn--sm" aria-label="提及成员" (click)="mentionOpen.set(!mentionOpen())">&#64; 提及成员</button>
                    @if (mentionOpen()) {
                      <div class="mention-pop" role="listbox" aria-label="成员列表">
                        @for (m of mentionMembers(); track m.userId) {
                          <button type="button" class="mention-item" role="option" (click)="insertMention(m.name, composerBox)">
                            <span class="avatar">{{ m.initial }}</span><span>{{ m.name }}</span>
                            <span class="hint">{{ m.status }}</span>
                          </button>
                        }
                      </div>
                    }
                  </span>
                  <span class="grow"></span>
                  <span class="hint">Ctrl+Enter 发送</span>
                  <button type="button" class="btn btn--sm btn--primary" [disabled]="!commentText().trim()" (click)="submitComment()">发表评论</button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>@if (commentsOpen()) {<aside class="comment-layer is-open" aria-label="行内评论浮层">
        <div class="row row--between"><strong>行内评论</strong>
          <button type="button" class="btn btn--sm" (click)="toggleComments()">收起</button></div>
        @for (c of inlineComments(); track c.id) {
          <article class="comment-card" role="article" [attr.aria-label]="c.author + ' 的评论'" (click)="flashAnchor(c.id)">
            <div class="comment-card__head">
              <span class="avatar" [attr.title]="c.author">{{ c.initial }}</span>
              <strong>{{ c.author }}</strong><span class="muted">{{ c.time }}</span>
              <span class="grow"></span>
              @if (canDelete(c)) {
                <button type="button" class="icon-btn" aria-label="删除评论" title="删除评论" (click)="deleteComment(c, $event)">🗑</button>
              }
            </div>
            <div class="comment-anchor-quote">关于「{{ c.anchor }}」</div>
            <div class="comment-card__body">{{ c.body }}</div>
          </article>
        } @empty {
          <div class="comment-card"><div class="comment-card__body">暂无行内评论。选中正文文字后点击「添加评论」。</div></div>
        }
      </aside>}</div>
    </scr-page>

    <!-- 添加行内评论（查看态） -->
    @if (showCommentModal()) {
      <scr-modal (closed)="closeCommentModal()">
        <h2>添加行内评论</h2>
        <p class="subtle">针对：「<strong>{{ pendingAnchor() }}</strong>」</p>
        <div class="field">
          <label>评论内容</label>
          <div class="comment-composer">
            <div class="composer-main">
              <textarea class="composer-input" rows="3" placeholder="写下你的评论，Ctrl+Enter 提交" aria-label="行内评论内容"
                [value]="commentDraft()" (input)="commentDraft.set($any($event.target).value)"
                (keydown.control.enter)="commitInlineComment()"></textarea>
              <div class="composer-toolbar">
                <span class="toolbar-pop-wrap">
                  <button type="button" class="btn btn--sm" aria-label="提及成员" (click)="mentionOpen.set(!mentionOpen())">&#64; 提及成员</button>
                  @if (mentionOpen()) {
                    <div class="mention-pop" role="listbox" aria-label="成员列表">
                      @for (m of mentionMembers(); track m.userId) {
                        <button type="button" class="mention-item" role="option" (click)="insertMentionDraft(m.name)">
                          <span class="avatar">{{ m.initial }}</span><span>{{ m.name }}</span>
                        </button>
                      }
                    </div>
                  }
                </span>
              </div>
            </div>
          </div>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeCommentModal()">取消</button>
          <button type="button" class="btn btn--primary" [disabled]="!commentDraft().trim()" (click)="commitInlineComment()">提交评论</button>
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
    @if (lightboxSrc()) {
      <scr-lightbox [src]="lightboxSrc()" [alt]="lightboxAlt()" (closed)="closeLightbox()" />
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

  /** 页面级评论 composer */
  readonly commentText = signal('');
  readonly mentionOpen = signal(false);
  /** 行内评论侧栏 / 抽屉 */
  readonly commentsOpen = signal(false);
  /** 行内评论弹窗 */
  readonly showCommentModal = signal(false);
  readonly commentDraft = signal('');
  readonly pendingAnchor = signal('');
  /** 查看态选区浮动按钮（相对正文容器） */
  readonly viewBubble = signal<{ top: number; left: number } | null>(null);
  /** 全屏看图 */
  readonly lightboxSrc = signal('');
  readonly lightboxAlt = signal('');

  readonly status = computed(() => statusBadge(this.store.page().status));
  /** 页面级评论（无锚点） */
  readonly pageLevelComments = computed(() => this.store.comments().filter((c) => !c.anchor));
  /** 行内评论（有锚点） */
  readonly inlineComments = computed(() => this.store.comments().filter((c) => c.anchor));
  /** @提及候选：当前组织成员（排除离职） */
  readonly mentionMembers = computed(() => this.store.members().filter((m) => m.status !== '已离职成员'));

  /** 选区浮动按钮的锚定选区（提交时包裹为高亮锚点） */
  private pendingRange: Range | null = null;
  private pendingAnchorText = '';
  private readonly docHost = viewChild.required<ElementRef<HTMLElement>>('docHost');

  get editLink(): unknown[] {
    return ['/o', this.ui.orgKey(), 'spaces', this.ui.spaceKey(), 'pages', this.ui.pageId() ?? '', 'edit'];
  }

  star(): void {
    this.ui.toast('收藏状态已更新', 'success');
  }
  exportPage(): void {
    this.ui.toast('导出任务已提交', 'success');
  }

  toggleComments(): void {
    this.commentsOpen.update((v) => !v);
  }

  /** 「行内评论」入口 / 抽屉打开：<1440px 下侧栏自动呈现为右侧抽屉。 */
  openCommentDrawer(): void {
    this.commentsOpen.set(true);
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

  /* --------------------------------------------------- 页面级评论 composer */
  onCommentInput(e: Event): void {
    this.commentText.set((e.target as HTMLTextAreaElement).value);
  }

  /** 在 textarea 光标处插入 @成员名。 */
  insertMention(name: string, box: HTMLTextAreaElement): void {
    const el = box;
    const start = el.selectionStart ?? this.commentText().length;
    const end = el.selectionEnd ?? start;
    const next = `${this.commentText().slice(0, start)}@${name} ${this.commentText().slice(end)}`;
    this.commentText.set(next);
    // 同步 DOM（ngModelRef 手动绑定）
    el.value = next;
    const caret = start + name.length + 2;
    el.focus();
    el.setSelectionRange(caret, caret);
    this.mentionOpen.set(false);
  }

  /** 行内评论弹窗内插入提及（commentDraft signal 驱动）。 */
  insertMentionDraft(name: string): void {
    this.commentDraft.update((v) => `${v}@${name} `);
    this.mentionOpen.set(false);
  }

  async submitComment(): Promise<void> {
    const id = this.ui.pageId();
    if (!id) return;
    const cid = await this.store.addComment(id, this.commentText(), '');
    if (cid) this.commentText.set('');
  }

  /* --------------------------------------------------- 行内评论（查看态） */
  /** 删除权限：仅评论作者本人或平台系统管理员（服务端同规则强校验）。 */
  canDelete(c: CommentRow): boolean {
    return c.authorUserId === this.store.me().userId || this.store.me().isSystemAdmin;
  }

  async deleteComment(c: CommentRow, e: Event): Promise<void> {
    e.stopPropagation();
    const pageId = this.ui.pageId();
    if (!pageId) return;
    await this.store.deleteComment(pageId, c.id);
  }

  /** mouseup 检测正文选区：非空 → 计算浮动按钮位置。 */
  onDocMouseup(): void {
    const sel = window.getSelection();
    const host = this.docHost().nativeElement;
    if (!sel || sel.isCollapsed || !sel.rangeCount || !host.contains(sel.anchorNode)) {
      this.viewBubble.set(null);
      return;
    }
    const text = sel.toString().trim();
    if (!text) {
      this.viewBubble.set(null);
      return;
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    const hostRect = host.getBoundingClientRect();
    this.pendingRange = sel.getRangeAt(0).cloneRange();
    this.pendingAnchorText = text.slice(0, 80);
    this.viewBubble.set({
      top: rect.top - hostRect.top - 40,
      left: rect.left - hostRect.left + rect.width / 2,
    });
  }

  addInlineComment(): void {
    if (!this.pendingRange) {
      this.ui.toast('请先选中正文文字');
      return;
    }
    this.pendingAnchor.set(this.pendingAnchorText);
    this.commentDraft.set('');
    this.showCommentModal.set(true);
  }

  closeCommentModal(): void {
    this.showCommentModal.set(false);
    this.mentionOpen.set(false);
  }

  /** 提交行内评论：包裹锚点 + 写入评论（anchorText 关联）。live 模式同一 POST /pages/{id}/comments 契约。 */
  async commitInlineComment(): Promise<void> {
    const pageId = this.ui.pageId();
    const body = this.commentDraft().trim();
    if (!pageId || !body || !this.pendingRange) return;
    const commentId = await this.store.addComment(pageId, body, this.pendingAnchorText);
    if (!commentId) return;
    this.wrapAnchor(this.pendingRange, commentId);
    this.showCommentModal.set(false);
    this.viewBubble.set(null);
    this.pendingRange = null;
    this.commentsOpen.set(true);
  }

  /** 用 span[data-comment-id] 包裹选区；跨块选择时退化为逐文本节点包裹。 */
  private wrapAnchor(range: globalThis.Range, commentId: string): void {
    const make = (): HTMLElement => {
      const span = document.createElement('span');
      span.setAttribute('data-comment-id', commentId);
      span.className = 'scr-comment-anchor';
      return span;
    };
    try {
      const span = make();
      range.surroundContents(span);
      return;
    } catch {
      // surroundContents 不支持跨元素选区：逐文本节点包装
    }
    const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
    const nodes: globalThis.Node[] = [];
    let n: globalThis.Node | null;
    while ((n = walker.nextNode())) {
      if (range.intersectsNode(n) && (n.textContent ?? '').trim()) nodes.push(n);
    }
    for (const t of nodes) {
      const span = make();
      t.parentNode?.insertBefore(span, t);
      span.appendChild(t as globalThis.Text);
    }
  }

  /** 点击评论卡片：滚动到锚点并闪烁高亮。 */
  flashAnchor(commentId: string): void {
    const el = this.docHost().nativeElement.querySelector<HTMLElement>(`[data-comment-id="${commentId}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('is-flash');
    void el.offsetWidth; // 重启动画
    el.classList.add('is-flash');
  }

  /* --------------------------------------------------- 正文图片全屏 */
  /** 正文容器点击委托：命中 <img> 进入全屏浏览。 */
  onDocClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target instanceof HTMLImageElement) {
      e.preventDefault();
      this.lightboxSrc.set(target.src);
      this.lightboxAlt.set(target.alt);
    }
  }
  openLightbox(e: MouseEvent): void {
    const img = e.target as HTMLImageElement;
    this.lightboxSrc.set(img.src);
    this.lightboxAlt.set(img.alt);
  }
  closeLightbox(): void {
    this.lightboxSrc.set('');
  }
}

/* ============================================================== P[17] 页面编辑 */
/* 编辑器：TipTap 3.x 全功能工具栏（生产级）。
 * 内置扩展：StarterKit（标题/加粗/斜体/下划线/删除线/行内代码/引用/代码块/分隔线/
 *   列表/链接/撤销重做）、TaskList/TaskItem（任务列表）、Table 全家桶（表格及行/列/表头操作）、
 *   Image（图片）、TextAlign（对齐）、TextStyle + Color/FontFamily/FontSize（文字色/字体/字号）、
 *   Highlight multicolor（底色高亮）、Subscript/Superscript（上下标）。
 * 自定义扩展：callout 提示框（四种变体）、status 状态标签（行内）、details 折叠块（div 版 NodeView，
 *   点击标题 setNodeMarkup 同步 attrs.open，展开态持久化）、scrToc 目录块、scrInclude Include 引用块、
 *   pageLink 组织内页面链接 mark、commentAnchor 行内评论锚点 mark（黄底高亮，可定位闪烁）。
 * 工具栏交互：全部分组流式排布（flex-wrap 自动填充每行，无空行浪费），右侧固定操作区
 *   （保存状态/重命名/发布/展开切换）；默认折叠为两行（底部渐隐），点击展开全部分区；
 *   全部按钮为图标 + 悬浮说明（data-tip）；选中表格时追加表格上下文行；选中文字时出现
 *   浮动「添加评论」按钮。
 * 行内评论：选区 → 浮动按钮/工具栏 → 评论弹窗 → commentAnchor mark 标黄 + 侧栏卡片
 *   （显示锚定文字）→ 点击卡片滚动定位并闪烁高亮。
 * 插入：图片/附件走上传弹窗（mock=本地 objectURL，live=POST /attachments/upload）；
 *   Include/页面链接走「页面选择器」弹窗（当前空间页面树 + 搜索）。
 * 契约：保存 payload = { version, blocks }（02 v2.3 §3.6），409 时 details.blockDiff 走冲突弹窗。 */

/* ---------------------------------------------------------------- 自定义扩展 */

/** 提示框块（原型「提示/警示面板」）：info | warning | success | danger */
const CalloutNode = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {
      variant: { default: 'info', parseHTML: (el: HTMLElement) => el.getAttribute('data-variant') ?? 'info' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-scr-callout]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return ['div',
      mergeAttributes(HTMLAttributes, {
        'data-scr-callout': '',
        'data-variant': node.attrs['variant'],
        class: `scr-callout scr-callout--${node.attrs['variant']}`,
      }),
      0,
    ];
  },
});

/** 状态标签（行内 atom）：进行中 / 已完成 / 已阻塞 等 */
const StatusNode = Node.create({
  name: 'status',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      text: { default: '进行中', parseHTML: (el: HTMLElement) => el.textContent ?? '进行中' },
      color: { default: 'blue', parseHTML: (el: HTMLElement) => el.getAttribute('data-color') ?? 'blue' },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-scr-status]' }];
  },
  renderHTML({ node }) {
    return ['span', {
      'data-scr-status': '',
      'data-color': node.attrs['color'],
      class: `scr-status scr-status--${node.attrs['color']}`,
      contenteditable: 'false',
    }, node.attrs['text']];
  },
});

/**
 * 折叠块：NodeView + summary 点击手动 toggle（原生 details 的默认行为会被
 * contenteditable 环境干扰，这里 preventDefault 后自行切换 open 并同步 attrs）。
 */
export const DetailsNode = Node.create({
  name: 'scrDetails',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {
      summary: { default: '点击展开', parseHTML: (el: HTMLElement) => el.querySelector('summary')?.textContent ?? '点击展开' },
      open: { default: false, parseHTML: (el: HTMLElement) => el.hasAttribute('open') },
    };
  },
  parseHTML() {
    return [{ tag: 'details' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return ['details',
      mergeAttributes(HTMLAttributes, { class: 'scr-details', open: node.attrs['open'] ? '' : null }),
      ['summary', { contenteditable: 'false' }, node.attrs['summary']],
      ['div', { class: 'scr-details__body' }, 0],
    ];
  },
  addNodeView() {
    // 普通 div 实现（不依赖原生 details/summary——contenteditable 下浏览器的
    // details 点击行为会被 ProseMirror 的 mousedown/selectNode 链路干扰）。
    // 点击标题 → setNodeMarkup 更新 attrs.open → update() 以 attrs 为唯一事实源重渲染；
    // attrs.open 随块 JSON 保存。
    return ({ node, editor, getPos }) => {
      let current = node;
      const dom = document.createElement('div');
      dom.className = 'scr-details';
      const summary = document.createElement('div');
      summary.className = 'scr-details__summary';
      summary.contentEditable = 'false';
      summary.textContent = node.attrs['summary'] ?? '点击展开';
      const contentDOM = document.createElement('div');
      contentDOM.className = 'scr-details__body';
      const apply = (open: boolean): void => {
        dom.classList.toggle('is-open', open);
        contentDOM.style.display = open ? '' : 'none';
        summary.textContent = current.attrs['summary'] ?? '点击展开';
      };
      summary.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const next = !dom.classList.contains('is-open');
        const pos = getPos();
        if (typeof pos === 'number') {
          const tr = editor.state.tr.setNodeMarkup(pos, undefined, { ...current.attrs, open: next });
          editor.view.dispatch(tr);
        } else {
          apply(next);
        }
      });
      dom.append(summary, contentDOM);
      apply(node.attrs['open'] ?? false);
      return {
        dom,
        contentDOM,
        update: (n) => {
          if (n.type.name !== 'scrDetails') return false;
          current = n;
          apply(n.attrs['open'] ?? false);
          return true;
        },
        selectNode: () => summary.classList.add('is-selected'),
        deselectNode: () => summary.classList.remove('is-selected'),
      };
    };
  },
});

/** 目录块（atom 占位；live 模式由服务端按标题层级渲染） */
const TocNode = Node.create({
  name: 'scrToc',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-scr-toc]' }];
  },
  renderHTML() {
    return ['div', { 'data-scr-toc': '', class: 'scr-toc', contenteditable: 'false' },
      ['div', { class: 'scr-toc__title' }, '目录'],
      ['div', { class: 'scr-toc__placeholder' }, '保存后由服务端按标题层级自动生成'],
    ];
  },
});

/**
 * Include 引用块（atom）：在正文里嵌入一块「目标页面的全部内容」，区域内部滚动展示。
 * NodeView 渲染头部（Include 标记 + 目标标题）+ 滚动容器（max-height 320px）；
 * 内容由 contentLoader(target) 提供（编辑页注入：mock 用本地页面内容，live TODO(api) 走 GET /pages/{pageId}/head）。
 */
const IncludeNode = Node.create({
  name: 'scrInclude',
  group: 'block',
  atom: true,
  selectable: true,
  addOptions() {
    return { contentLoader: (_target: string): string => '' };
  },
  addAttributes() {
    return {
      target: { default: '', parseHTML: (el: HTMLElement) => el.getAttribute('data-target') ?? '' },
      mode: { default: 'embed' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-scr-include]' }];
  },
  renderHTML({ node }) {
    return ['div', {
      'data-scr-include': '',
      'data-target': node.attrs['target'],
      class: 'scr-include scr-include--embedded',
      contenteditable: 'false',
    },
      ['div', { class: 'scr-include__head' },
        ['span', { class: 'scr-include__tag' }, 'Include'],
        ['span', { class: 'scr-include__target' }, node.attrs['target'] || '未指定目标页面'],
      ],
      ['div', { class: 'scr-include__scroll' }],
    ];
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('div');
      dom.className = 'scr-include scr-include--embedded';
      dom.setAttribute('data-scr-include', '');
      dom.setAttribute('data-target', node.attrs['target'] ?? '');
      dom.contentEditable = 'false';
      const head = document.createElement('div');
      head.className = 'scr-include__head';
      const tag = document.createElement('span');
      tag.className = 'scr-include__tag';
      tag.textContent = 'Include';
      const title = document.createElement('span');
      title.className = 'scr-include__target';
      title.textContent = node.attrs['target'] || '未指定目标页面';
      head.append(tag, title);
      const scroll = document.createElement('div');
      scroll.className = 'scr-include__scroll';
      const html = this.options.contentLoader(node.attrs['target'] ?? '');
      if (html) scroll.innerHTML = html;
      else scroll.innerHTML = '<div class="scr-include__empty">无法加载目标页面内容</div>';
      dom.append(head, scroll);
      return { dom };
    };
  },
});

/**
 * 图片扩展（编辑态可调大小）：
 * - width 属性（px 字符串）随块序列化保存，查看/编辑渲染一致；
 * - NodeView 渲染包裹层 + 右下角拖拽手柄，pointer 拖拽实时调宽（120px–容器宽），松手写回 attrs。
 */
const ImageNode = TipTapImage.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null as string | null,
        parseHTML: (el: HTMLElement) => el.getAttribute('data-width') ?? el.style.width ?? null,
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs['width'] ? { 'data-width': attrs['width'] as string, style: `width:${attrs['width'] as string}` } : {},
      },
    };
  },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const wrap = document.createElement('div');
      wrap.className = 'scr-img-wrap';
      const img = document.createElement('img');
      img.src = node.attrs['src'] ?? '';
      img.alt = node.attrs['alt'] ?? '';
      if (node.attrs['width']) img.style.width = node.attrs['width'] as string;
      const handle = document.createElement('div');
      handle.className = 'scr-img-handle';
      handle.title = '拖拽调整图片大小';
      handle.addEventListener('pointerdown', (e: PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const startX = e.clientX;
        const startW = img.getBoundingClientRect().width;
        handle.setPointerCapture(e.pointerId);
        const clamp = (w: number): string => `${Math.round(Math.max(120, Math.min(w, 960)))}px`;
        const move = (ev: PointerEvent): void => {
          img.style.width = clamp(startW + (ev.clientX - startX));
        };
        const up = (ev: PointerEvent): void => {
          handle.releasePointerCapture(e.pointerId);
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', up);
          const pos = getPos();
          if (typeof pos !== 'number') return;
          const tr = editor.state.tr.setNodeMarkup(pos, undefined, {
            ...node.attrs,
            width: clamp(startW + (ev.clientX - startX)),
          });
          editor.view.dispatch(tr);
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
      });
      wrap.append(img, handle);
      return {
        dom: wrap,
        selectNode: () => wrap.classList.add('is-selected'),
        deselectNode: () => wrap.classList.remove('is-selected'),
      };
    };
  },
});

/** 组织内页面链接 mark：锚定 pageId，跳转不依赖页面标题 */
const PageLinkMark = Mark.create({
  name: 'pageLink',
  inclusive: false,
  addAttributes() {
    return {
      pageId: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute('data-page-id') },
      title: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute('data-title') },
    };
  },
  parseHTML() {
    return [{ tag: 'a[data-page-id]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['a', mergeAttributes(HTMLAttributes, { class: 'scr-pagelink' })];
  },
});

/** 行内评论锚点 mark：黄底高亮被评论的文字，data-comment-id 关联侧栏评论卡片 */
const CommentMark = Mark.create({
  name: 'commentAnchor',
  inclusive: false,
  addAttributes() {
    return {
      commentId: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute('data-comment-id') },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-comment-id]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { class: 'scr-comment-anchor' })];
  },
});

/** 链接扩展（含 download 属性）：文件链接强制下载，不做在线预览 */
const FileAwareLink = Link.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      download: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute('download'),
        renderHTML: (attrs: Record<string, unknown>) => (attrs['download'] ? { download: attrs['download'] as string } : {}),
      },
    };
  },
});

/* ---------------------------------------------------------------- 页面选择器辅助 */

/** 页面树扁平化（选择器列表用） */
interface PickerPage { id: string; title: string; depth: number }
function flattenTree(nodes: TreeNode[], depth = 0, out: PickerPage[] = []): PickerPage[] {
  for (const n of nodes) {
    out.push({ id: n.id, title: n.title, depth });
    flattenTree(n.children ?? [], depth + 1, out);
  }
  return out;
}

/* ---------------------------------------------------------------- 组件 */
@Component({
  selector: 'scr-page-edit',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, ModalComponent, IconComponent, LightboxComponent],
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
        <div class="editor-toolbar" role="toolbar" aria-label="格式工具栏">
          <!-- 紧凑流式布局：所有分组 flex-wrap 自动填满每一行，右侧固定操作区 -->
          <div class="toolbar-layout">
            <div class="toolbar-flow">
              <!-- 常用区：六个最高频操作 -->
              <div class="toolbar-group" aria-label="常用">
                <button type="button" class="tool-btn" data-tip="加粗 (Ctrl+B)" aria-label="加粗" [class.is-active]="isOn('bold')" (click)="tb('bold')"><scr-icon name="tb-bold" /></button>
                <button type="button" class="tool-btn" data-tip="插入链接" aria-label="插入链接" [class.is-active]="isOn('link')" (click)="tb('link')"><scr-icon name="tb-link" /></button>
                <button type="button" class="tool-btn" data-tip="无序列表" aria-label="无序列表" [class.is-active]="isOn('bulletList')" (click)="tb('bulletList')"><scr-icon name="tb-list-ul" /></button>
                <button type="button" class="tool-btn" data-tip="插入图片（上传）" aria-label="插入图片" (click)="openImageModal()"><scr-icon name="tb-image" /></button>
                <button type="button" class="tool-btn" data-tip="插入表格" aria-label="插入表格" (click)="tb('insertTable')"><scr-icon name="tb-table" /></button>
              </div>
              <!-- 文字格式 -->
              <div class="toolbar-group" aria-label="文字格式">
                <button type="button" class="tool-btn" data-tip="加粗" aria-label="加粗" [class.is-active]="isOn('bold')" (click)="tb('bold')"><scr-icon name="tb-bold" /></button>
                <button type="button" class="tool-btn" data-tip="斜体" aria-label="斜体" [class.is-active]="isOn('italic')" (click)="tb('italic')"><scr-icon name="tb-italic" /></button>
                <button type="button" class="tool-btn" data-tip="下划线" aria-label="下划线" [class.is-active]="isOn('underline')" (click)="tb('underline')"><scr-icon name="tb-underline" /></button>
                <button type="button" class="tool-btn" data-tip="删除线" aria-label="删除线" [class.is-active]="isOn('strike')" (click)="tb('strike')"><scr-icon name="tb-strike" /></button>
                <button type="button" class="tool-btn" data-tip="行内代码" aria-label="行内代码" [class.is-active]="isOn('code')" (click)="tb('code')"><scr-icon name="tb-code" /></button>
                <button type="button" class="tool-btn" data-tip="上标" aria-label="上标" [class.is-active]="isOn('superscript')" (click)="tb('superscript')"><scr-icon name="tb-sup" /></button>
                <button type="button" class="tool-btn" data-tip="下标" aria-label="下标" [class.is-active]="isOn('subscript')" (click)="tb('subscript')"><scr-icon name="tb-sub" /></button>
                <button type="button" class="tool-btn" data-tip="清除格式" aria-label="清除格式" (click)="tb('clear')"><scr-icon name="tb-clear" /></button>
              </div>
              <!-- 颜色 -->
              <div class="toolbar-group" aria-label="颜色">
                <span class="toolbar-pop-wrap">
                  <button type="button" class="tool-btn" data-tip="文字颜色" aria-label="文字颜色" (click)="colorOpen.set(!colorOpen())"><scr-icon name="tb-color" /></button>
                  @if (colorOpen()) {
                    <div class="toolbar-colors" role="menu" aria-label="文字颜色色板">
                      @for (c of palette; track c) {
                        <button type="button" class="color-dot" role="menuitem" [attr.aria-label]="'文字颜色 ' + c" [style.background]="c" (click)="tb('color:' + c)"></button>
                      }
                      <button type="button" class="tool-btn" role="menuitem" aria-label="恢复默认颜色" data-tip="恢复默认" (click)="tb('unSetColor')">✕</button>
                    </div>
                  }
                </span>
                <span class="toolbar-pop-wrap">
                  <button type="button" class="tool-btn" data-tip="底色高亮" aria-label="底色高亮" [class.is-active]="isOn('highlight')" (click)="hlOpen.set(!hlOpen())"><scr-icon name="tb-highlight" /></button>
                  @if (hlOpen()) {
                    <div class="toolbar-colors" role="menu" aria-label="底色色板">
                      @for (c of hlPalette; track c) {
                        <button type="button" class="color-dot" role="menuitem" [attr.aria-label]="'底色 ' + c" [style.background]="c" (click)="tb('hl:' + c)"></button>
                      }
                      <button type="button" class="tool-btn" role="menuitem" aria-label="取消高亮" data-tip="取消高亮" (click)="tb('unHl')">✕</button>
                    </div>
                  }
                </span>
              </div>
              <!-- 字体字号 -->
              <div class="toolbar-group" aria-label="字体字号">
                <select class="tool-select" data-tip="字体" aria-label="字体" (change)="tbFont($event)">
                  <option value="">字体</option>
                  <option value='"Songti SC","SimSun",serif'>宋体</option>
                  <option value='"SimHei","Heiti SC",sans-serif'>黑体</option>
                  <option value='"Kaiti SC","KaiTi",serif'>楷体</option>
                  <option value='"Microsoft YaHei",sans-serif'>微软雅黑</option>
                  <option value='Consolas,"Courier New",monospace'>等宽字体</option>
                </select>
                <select class="tool-select" data-tip="字号" aria-label="字号" (change)="tbSize($event)">
                  <option value="">字号</option>
                  @for (s of fontSizes; track s) { <option [value]="s">{{ s }}</option> }
                </select>
              </div>
              <!-- 块类型 -->
              <div class="toolbar-group" aria-label="块类型">
                <select class="tool-select" data-tip="块类型" aria-label="块类型" (change)="tbBlock($event)">
                  <option value="p" [selected]="currentBlock() === 'p'">正文</option>
                  <option value="h1" [selected]="currentBlock() === 'h1'">标题 1</option>
                  <option value="h2" [selected]="currentBlock() === 'h2'">标题 2</option>
                  <option value="h3" [selected]="currentBlock() === 'h3'">标题 3</option>
                  <option value="h4" [selected]="currentBlock() === 'h4'">标题 4</option>
                  <option value="quote" [selected]="currentBlock() === 'quote'">引用</option>
                  <option value="code" [selected]="currentBlock() === 'code'">代码块</option>
                  <option value="ol" [selected]="currentBlock() === 'ol'">有序列表</option>
                  <option value="ul" [selected]="currentBlock() === 'ul'">无序列表</option>
                  <option value="task" [selected]="currentBlock() === 'task'">任务列表</option>
                </select>
              </div>
              <!-- 列表与引用 -->
              <div class="toolbar-group" aria-label="列表与引用">
                <button type="button" class="tool-btn" data-tip="有序列表" aria-label="有序列表" [class.is-active]="isOn('orderedList')" (click)="tb('orderedList')"><scr-icon name="tb-list-ol" /></button>
                <button type="button" class="tool-btn" data-tip="无序列表" aria-label="无序列表" [class.is-active]="isOn('bulletList')" (click)="tb('bulletList')"><scr-icon name="tb-list-ul" /></button>
                <button type="button" class="tool-btn" data-tip="任务列表" aria-label="任务列表" [class.is-active]="isOn('taskList')" (click)="tb('taskList')"><scr-icon name="tb-task" /></button>
                <button type="button" class="tool-btn" data-tip="引用" aria-label="引用" [class.is-active]="isOn('blockquote')" (click)="tb('blockquote')"><scr-icon name="tb-quote" /></button>
                <button type="button" class="tool-btn" data-tip="增加缩进" aria-label="增加缩进" (click)="tb('indent')"><scr-icon name="tb-indent" /></button>
                <button type="button" class="tool-btn" data-tip="减少缩进" aria-label="减少缩进" (click)="tb('outdent')"><scr-icon name="tb-outdent" /></button>
              </div>
              <!-- 对齐 -->
              <div class="toolbar-group" aria-label="对齐">
                <button type="button" class="tool-btn" data-tip="左对齐" aria-label="左对齐" [class.is-active]="isOn('alignLeft')" (click)="tb('alignLeft')"><scr-icon name="tb-align-left" /></button>
                <button type="button" class="tool-btn" data-tip="居中" aria-label="居中" [class.is-active]="isOn('alignCenter')" (click)="tb('alignCenter')"><scr-icon name="tb-align-center" /></button>
                <button type="button" class="tool-btn" data-tip="右对齐" aria-label="右对齐" [class.is-active]="isOn('alignRight')" (click)="tb('alignRight')"><scr-icon name="tb-align-right" /></button>
                <button type="button" class="tool-btn" data-tip="两端对齐" aria-label="两端对齐" [class.is-active]="isOn('alignJustify')" (click)="tb('alignJustify')"><scr-icon name="tb-align-justify" /></button>
              </div>
              <!-- 插入 -->
              <div class="toolbar-group" aria-label="插入">
                <button type="button" class="tool-btn" data-tip="插入图片（上传）" aria-label="插入图片" (click)="openImageModal()"><scr-icon name="tb-image" /></button>
                <button type="button" class="tool-btn" data-tip="插入附件（上传）" aria-label="插入附件" (click)="openAttachModal()"><scr-icon name="tb-attach" /></button>
                <button type="button" class="tool-btn" data-tip="插入表格" aria-label="插入表格" (click)="tb('insertTable')"><scr-icon name="tb-table" /></button>
                <button type="button" class="tool-btn" data-tip="插入分隔线" aria-label="插入分隔线" (click)="tb('hr')"><scr-icon name="tb-hr" /></button>
                <button type="button" class="tool-btn" data-tip="插入提示框" aria-label="插入提示框" (click)="calloutOpen.set(!calloutOpen())"><scr-icon name="tb-callout" /></button>
                @if (calloutOpen()) {
                  <div class="toolbar-colors toolbar-colors--list" role="menu" aria-label="提示框样式">
                    @for (v of calloutVariants; track v[0]) {
                      <button type="button" class="toolbar-list-item" role="menuitem" (click)="tb('callout:' + v[0])">{{ v[1] }}</button>
                    }
                  </div>
                }
                <button type="button" class="tool-btn" data-tip="插入状态标签" aria-label="插入状态标签" (click)="tb('status')"><scr-icon name="tb-status" /></button>
                <button type="button" class="tool-btn" data-tip="插入折叠块" aria-label="插入折叠块" (click)="tb('details')"><scr-icon name="tb-details" /></button>
                <button type="button" class="tool-btn" data-tip="插入目录" aria-label="插入目录" (click)="tb('toc')"><scr-icon name="tb-toc" /></button>
                <button type="button" class="tool-btn" data-tip="插入 Include 引用块（选择页面）" aria-label="插入 Include 引用块" (click)="openPicker('include')"><scr-icon name="tb-include" /></button>
                <button type="button" class="tool-btn" data-tip="插入页面链接（选择页面）" aria-label="插入页面链接" (click)="openPicker('pageLink')"><scr-icon name="pin" /></button>
              </div>
              <!-- 编辑历史 -->
              <div class="toolbar-group" aria-label="编辑历史">
                <button type="button" class="tool-btn" data-tip="撤销 (Ctrl+Z)" aria-label="撤销" (click)="tb('undo')"><scr-icon name="tb-undo" /></button>
                <button type="button" class="tool-btn" data-tip="重做 (Ctrl+Shift+Z)" aria-label="重做" (click)="tb('redo')"><scr-icon name="tb-redo" /></button>
              </div>
            </div>
            <!-- 右侧固定操作区：不参与换行 -->
            <div class="toolbar-side">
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
          </div>
          <!-- 表格上下文行：光标位于表格内时追加显示 -->
          @if (isOn('table')) {
            <div class="toolbar-row toolbar-row--table" aria-label="表格操作">
              <div class="toolbar-group">
                <button type="button" class="tool-btn" data-tip="上方插入行" aria-label="上方插入行" (click)="tbTable('addRowBefore')">↑＋</button>
                <button type="button" class="tool-btn" data-tip="下方插入行" aria-label="下方插入行" (click)="tbTable('addRowAfter')">↓＋</button>
                <button type="button" class="tool-btn" data-tip="删除当前行" aria-label="删除当前行" (click)="tbTable('deleteRow')">↓－</button>
                <button type="button" class="tool-btn" data-tip="左侧插入列" aria-label="左侧插入列" (click)="tbTable('addColumnBefore')">←＋</button>
                <button type="button" class="tool-btn" data-tip="右侧插入列" aria-label="右侧插入列" (click)="tbTable('addColumnAfter')">→＋</button>
                <button type="button" class="tool-btn" data-tip="删除当前列" aria-label="删除当前列" (click)="tbTable('deleteColumn')">→－</button>
              </div>
              <div class="toolbar-group">
                <button type="button" class="tool-btn" data-tip="切换表头行" aria-label="切换表头行" (click)="tbTable('toggleHeaderRow')">表头</button>
                <button type="button" class="tool-btn" data-tip="合并单元格" aria-label="合并单元格" (click)="tbTable('mergeCells')">合并</button>
                <button type="button" class="tool-btn" data-tip="拆分单元格" aria-label="拆分单元格" (click)="tbTable('splitCell')">拆分</button>
                <button type="button" class="tool-btn" data-tip="删除整个表格" aria-label="删除整个表格" (click)="tbTable('deleteTable')">🗑</button>
              </div>
            </div>
          }
          <!-- 提示框样式弹层由「插入提示框」按钮直接切换 -->
        </div>

        <!-- TipTap 编辑器宿主：ProseMirror 挂载点（初始内容由组件注入） -->
        <div class="editor-doc-wrap" (click)="onEditorClick($event)">
          <div #editorHost class="editor-doc doc" role="textbox" aria-multiline="true" aria-label="页面正文"></div>
        </div>

        <div class="row" style="gap:var(--scr-space-2);margin-top:var(--scr-space-3)">
          <button type="button" class="btn btn--sm" (click)="toggleComments()">行内评论（{{ inlineComments().length }}）</button>
          <span class="hint">输入后 1.2s 自动保存；图片点击可全屏浏览；行内评论在查看页添加。</span>
        </div>
      </div>@if (commentsOpen()) {<aside class="comment-layer is-open" aria-label="行内评论浮层">
        <div class="row row--between"><strong>行内评论</strong>
          <button type="button" class="btn btn--sm" (click)="toggleComments()">收起</button></div>
        @for (c of inlineComments(); track c.id) {
          <article class="comment-card" role="article" [attr.aria-label]="c.author + ' 的评论'" (click)="flashAnchor(c.id)">
            <div class="comment-card__head">
              <span class="avatar" [attr.title]="c.author">{{ c.author.slice(0, 1) }}</span>
              <strong>{{ c.author }}</strong><span class="muted">{{ c.time }}</span>
              <span class="grow"></span>
              @if (canDelete(c)) {
                <button type="button" class="icon-btn" aria-label="删除评论" title="删除评论" (click)="deleteComment(c, $event)">🗑</button>
              }
            </div>
            <div class="comment-anchor-quote">关于「{{ c.anchor }}」</div>
            <div class="comment-card__body">{{ c.body }}</div>
          </article>
        } @empty {
          <div class="comment-card"><div class="comment-card__body">暂无行内评论。在查看页选中文字添加。</div></div>
        }
      </aside>}</div>
    </scr-page>

    <!-- 插入图片（上传）：拖拽/点击选择 → 回显文件 → 确认上传 -->
    @if (showImageModal()) {
      <scr-modal (closed)="closeImageModal()">
        <h2>插入图片</h2>
        <input #imgFile type="file" accept="image/*" hidden aria-label="选择图片文件" (change)="onImagePicked($event)">
        <div class="dropzone dropzone--modal" role="button" tabindex="0" aria-label="选择图片：拖拽或点击"
          (click)="imgFile.click()" (keydown.enter)="imgFile.click()"
          (dragover)="$event.preventDefault()" (drop)="onImageDrop($event)">
          <scr-icon name="tb-image" />
          拖拽图片到此处，或点击选择
          <span class="progress-note">PNG / JPEG / WebP / GIF，≤ 10MB</span>
        </div>
        @if (pickedImage(); as f) {
          <div class="upload-picked"><scr-icon name="doc" /> {{ f.name }}<span class="hint">{{ pickedImageSize() }}</span></div>
        }
        @if (uploading()) {
          <div class="progress-track mt-2" aria-label="上传进度"><div class="progress-fill" style="width: 60%"></div></div>
          <p class="hint">上传中…</p>
        }
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeImageModal()">取消</button>
          <button type="button" class="btn btn--primary" [disabled]="!pickedImage() || uploading()" (click)="uploadImage()">开始上传</button>
        </div>
      </scr-modal>
    }

    <!-- 插入文件（上传）：文件一律 download 链接 -->
    @if (showAttachModal()) {
      <scr-modal (closed)="closeAttachModal()">
        <h2>插入文件</h2>
        <input #attFile type="file" hidden aria-label="选择文件" (change)="onAttachPicked($event)">
        <div class="dropzone dropzone--modal" role="button" tabindex="0" aria-label="选择文件：拖拽或点击"
          (click)="attFile.click()" (keydown.enter)="attFile.click()"
          (dragover)="$event.preventDefault()" (drop)="onAttachDrop($event)">
          <scr-icon name="tb-attach" />
          拖拽文件到此处，或点击选择
          <span class="progress-note">任意类型，≤ 100MB；插入后为下载链接</span>
        </div>
        @if (pickedAttach(); as f) {
          <div class="upload-picked"><scr-icon name="doc" /> {{ f.name }}<span class="hint">{{ pickedAttachSize() }}</span></div>
        }
        @if (uploading()) {
          <div class="progress-track mt-2" aria-label="上传进度"><div class="progress-fill" style="width: 60%"></div></div>
          <p class="hint">上传中…</p>
        }
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeAttachModal()">取消</button>
          <button type="button" class="btn btn--primary" [disabled]="!pickedAttach() || uploading()" (click)="uploadAttach()">开始上传</button>
        </div>
      </scr-modal>
    }

    <!-- 插入链接（统一弹窗，替代浏览器 prompt） -->
    @if (showLinkModal()) {
      <scr-modal (closed)="closeLinkModal()">
        <h2>{{ linkExists() ? '编辑链接' : '插入链接' }}</h2>
        <div class="field">
          <label>链接地址</label>
          <input class="input" placeholder="https://…" aria-label="链接地址" [value]="linkUrl()" (input)="linkUrl.set($any($event.target).value)">
        </div>
        @if (!linkExists()) {
          <div class="field">
            <label>显示文字（留空保持选中文字）</label>
            <input class="input" placeholder="例如：查看文档" aria-label="链接显示文字" [value]="linkText()" (input)="linkText.set($any($event.target).value)">
          </div>
        }
        <div class="modal__actions">
          @if (linkExists()) {
            <button type="button" class="btn btn--danger-text" (click)="unlink()">移除链接</button>
          }
          <span class="grow"></span>
          <button type="button" class="btn" (click)="closeLinkModal()">取消</button>
          <button type="button" class="btn btn--primary" [disabled]="!linkUrl().trim()" (click)="commitLink()">确定</button>
        </div>
      </scr-modal>
    }

    <!-- 插入状态标签（统一弹窗） -->
    @if (showStatusModal()) {
      <scr-modal (closed)="closeStatusModal()">
        <h2>插入状态标签</h2>
        <div class="field">
          <label>状态文字</label>
          <input class="input" placeholder="例如：进行中 / 已阻塞" aria-label="状态文字" [value]="statusText()" (input)="statusText.set($any($event.target).value)">
        </div>
        <div class="field">
          <label>颜色</label>
          <div class="row">
            @for (c of statusColors; track c[0]) {
              <button type="button" class="color-dot" [attr.aria-label]="c[1]" [style.background]="c[2]"
                [class.is-picked]="statusColor() === c[0]" (click)="statusColor.set(c[0])"></button>
            }
            <span class="hint">{{ statusColorLabel() }}</span>
          </div>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closeStatusModal()">取消</button>
          <button type="button" class="btn btn--primary" [disabled]="!statusText().trim()" (click)="commitStatus()">插入</button>
        </div>
      </scr-modal>
    }

    <!-- 页面选择器（Include / 页面链接共用） -->
    @if (showPicker()) {
      <scr-modal (closed)="closePicker()">
        <h2>{{ showPicker() === 'include' ? '选择 Include 目标页面' : '插入页面链接' }}</h2>
        <div class="field">
          <input class="input" placeholder="搜索页面标题" aria-label="搜索页面标题" [value]="pickerQuery()" (input)="pickerQuery.set($any($event.target).value)">
        </div>
        <div class="picker-list" role="listbox" aria-label="页面列表">
          @for (p of pickerPages(); track p.id) {
            <button type="button" class="picker-item" role="option" [style.padding-left.px]="12 + p.depth * 20" (click)="pickPage(p)">
              <scr-icon name="doc" />
              <span class="grow">{{ p.title }}</span>
              @if (showPicker() === 'include') { <span class="hint">Include</span> }
            </button>
          } @empty {
            <div class="picker-item is-empty">当前空间没有匹配的页面</div>
          }
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closePicker()">取消</button>
        </div>
      </scr-modal>
    }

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
    @if (lightboxSrc()) {
      <scr-lightbox [src]="lightboxSrc()" [alt]="lightboxAlt()" (closed)="closeLightbox()" />
    }
  `,
})
export class PageEditPage implements AfterViewInit {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly showConflictBanner = signal(false);
  readonly showHeadBanner = signal(false);
  readonly showConflictModal = signal(false);
  readonly showRename = signal(false);
  readonly renameText = signal('');

  /** 行内评论侧栏展开态（默认收起，不占版面；评论在查看页添加，这里只读展示 + 定位） */
  readonly commentsOpen = signal(false);

  /** 工具栏完整展示（紧凑流式排布），无折叠态 */

  /** 色板 / 提示框样式弹层 */
  readonly colorOpen = signal(false);
  readonly hlOpen = signal(false);
  readonly calloutOpen = signal(false);

  /** 行内评论（来自查看页添加的锚点评论） */
  readonly inlineComments = computed(() => this.store.comments().filter((c) => c.anchor));
  /** 上传弹窗 */
  readonly showImageModal = signal(false);
  readonly showAttachModal = signal(false);
  readonly uploading = signal(false);
  /** 页面选择器 */
  readonly showPicker = signal<'include' | 'pageLink' | null>(null);
  readonly pickerQuery = signal('');

  /** 全屏看图（正文图片点击浏览） */
  readonly lightboxSrc = signal('');
  readonly lightboxAlt = signal('');

  /** 文字颜色色板 */
  readonly palette: readonly string[] = ['#1f2328', '#e03131', '#e8590c', '#f08c00', '#2f9e44', '#1971c2', '#6741d9', '#c2255c'];
  /** 高亮底色色板 */
  readonly hlPalette: readonly string[] = ['#fff3bf', '#ffe8cc', '#d3f9d8', '#d0ebff', '#e5dbff', '#ffdeeb', '#e9ecef'];
  /** 提示框变体（信息/警告/成功/危险） */
  readonly calloutVariants: ReadonlyArray<readonly [string, string]> = [
    ['info', '信息提示（蓝）'], ['warning', '警告（黄）'], ['success', '成功（绿）'], ['danger', '危险（红）'],
  ];
  /** 字号可选值 */
  readonly fontSizes: readonly string[] = ['12px', '14px', '16px', '18px', '20px', '24px', '32px'];

  readonly saveCls = computed(() => {
    switch (this.ui.saveState()) {
      case 'saving': return 'is-saving';
      case 'saved': return 'is-saved';
      case 'failed': return 'is-failed';
      case 'conflict': return 'is-conflict';
      default: return '';
    }
  });

  /** 页面选择器列表（当前空间页面树扁平化 + 搜索过滤） */
  readonly pickerPages = computed<PickerPage[]>(() => {
    const q = this.pickerQuery().trim();
    const all = flattenTree(this.store.treeData());
    return q ? all.filter((p) => p.title.includes(q)) : all;
  });

  /* ---------------------------------------------------------------- TipTap */
  private readonly editorHost = viewChild.required<ElementRef<HTMLElement>>('editorHost');
  readonly editor = signal<Editor | null>(null);
  /** 选中态版本号：事务后自增，驱动工具栏 is-active 重渲染（OnPush）。 */
  readonly editorTick = signal(0);

  /** 编辑器内初始内容（live 模式应为 GET /pages/{id} 返回的 blocks 渲染结果） */
  private static readonly INITIAL_CONTENT = `
    <h1>产品需求总览</h1>
    <div data-scr-callout data-variant="info"><p>信息：本页汇总产品需求的整体范围与优先级，发布前请确认检查清单已完成。</p></div>
    <h2>背景</h2>
    <p>本页汇总产品需求的整体范围与优先级，供空间成员对齐。状态：<span data-scr-status data-color="blue">进行中</span></p>
    <div data-scr-toc></div>
    <h2>范围</h2>
    <ul><li>覆盖空间与页面管理、块级编辑、评论与权限。</li><li>发布即产生新版本。</li></ul>
    <details open><summary>验收关注点（点击折叠）</summary><div><ol><li>权限判定只来自服务端授权。</li><li>块级评论锚点依赖稳定 blockId。</li></ol></div></details>
    <pre><code>POST /spaces/{spaceId}/pages</code></pre>
    <hr>
  `;

  constructor() {
    // 原型初始保存状态为「未保存」
    this.ui.setSaveState('dirty');
    this.destroyRef.onDestroy(() => this.editor()?.destroy());
  }

  /** 正文内点击图片 → 全屏浏览（事件委托）。 */
  onEditorClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target instanceof HTMLImageElement) {
      e.preventDefault();
      this.lightboxSrc.set(target.src);
      this.lightboxAlt.set(target.alt);
    }
  }
  closeLightbox(): void {
    this.lightboxSrc.set('');
  }

  ngAfterViewInit(): void {
    const host = this.editorHost().nativeElement;
    const editor = new Editor({
      element: host,
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3, 4] },
          link: false,
        }),
        FileAwareLink.configure({ openOnClick: false }),
        TaskList,
        TaskItem.configure({ nested: true }),
        Table.configure({ resizable: false }),
        TableRow,
        TableHeader,
        TableCell,
        ImageNode,
        TextAlign.configure({ types: ['heading', 'paragraph'] }),
        TextStyle,
        Color,
        FontFamily,
        FontSize,
        Highlight.configure({ multicolor: true }),
        Subscript,
        Superscript,
        CalloutNode,
        StatusNode,
        DetailsNode,
        TocNode,
        IncludeNode.configure({ contentLoader: (target) => this.buildIncludeHtml(target) }),
        PageLinkMark,
        CommentMark,
      ],
      content: PageEditPage.INITIAL_CONTENT,
      editorProps: { attributes: { spellcheck: 'false' } },
    });
    editor.on('update', () => this.markDirty());
    editor.on('selectionUpdate', () => this.editorTick.update((v) => v + 1));
    this.editor.set(editor);
  }

  /** 统一命令入口：tb(action) → TipTap 命令链。 */
  tb(action: string): void {
    const ed = this.editor();
    if (!ed) return;
    const c = () => ed.chain().focus();
    // 色板项："color:#hex" / "hl:#hex"
    if (action.startsWith('color:')) {
      c().setColor(action.slice(6)).run();
      this.colorOpen.set(false);
      this.bump();
      return;
    }
    if (action.startsWith('hl:')) {
      c().setHighlight({ color: action.slice(3) }).run();
      this.hlOpen.set(false);
      this.bump();
      return;
    }
    // 提示框变体："callout:info" 等
    if (action.startsWith('callout:')) {
      c().setParagraph().wrapIn('callout', { variant: action.slice(8) }).run();
      this.calloutOpen.set(false);
      this.bump();
      return;
    }
    switch (action) {
      // ---- 行内格式 ----
      case 'bold': c().toggleBold().run(); break;
      case 'italic': c().toggleItalic().run(); break;
      case 'underline': c().toggleUnderline().run(); break;
      case 'strike': c().toggleStrike().run(); break;
      case 'code': c().toggleCode().run(); break;
      case 'superscript': c().toggleSuperscript().run(); break;
      case 'subscript': c().toggleSubscript().run(); break;
      case 'clear': c().unsetAllMarks().clearNodes().run(); break;
      case 'unSetColor': c().unsetColor().run(); this.colorOpen.set(false); break;
      case 'unHl': c().unsetHighlight().run(); this.hlOpen.set(false); break;
      // ---- 块与列表 ----
      case 'bulletList': c().toggleBulletList().run(); break;
      case 'orderedList': c().toggleOrderedList().run(); break;
      case 'taskList': c().toggleTaskList().run(); break;
      case 'blockquote': c().toggleBlockquote().run(); break;
      case 'codeBlock': c().toggleCodeBlock().run(); break;
      case 'hr': c().setHorizontalRule().run(); break;
      case 'indent': this.sinkList(1); break;
      case 'outdent': this.sinkList(-1); break;
      // ---- 对齐 ----
      case 'alignLeft': c().setTextAlign('left').run(); break;
      case 'alignCenter': c().setTextAlign('center').run(); break;
      case 'alignRight': c().setTextAlign('right').run(); break;
      case 'alignJustify': c().setTextAlign('justify').run(); break;
      // ---- 历史 ----
      case 'undo': c().undo().run(); break;
      case 'redo': c().redo().run(); break;
      // ---- 插入 ----
      case 'link': this.openLinkModal(); break;
      case 'insertTable': c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); break;
      case 'status': this.openStatusModal(); break;
      case 'details': c().setParagraph().wrapIn('scrDetails', { summary: '点击展开' }).run(); break;
      case 'toc': c().insertContent({ type: 'scrToc' }).run(); break;
      default:
        this.ui.toast(`未知命令：${action}`);
    }
    this.bump();
  }

  /** 表格命令入口（上下文行）。 */
  tbTable(cmd: string): void {
    const ed = this.editor();
    if (!ed) return;
    const chain = ed.chain().focus();
    const fn = (chain as unknown as Record<string, () => { run: () => void }>)[cmd];
    if (typeof fn === 'function') fn.call(chain).run();
    this.bump();
  }

  /** 字体选择。 */
  tbFont(e: Event): void {
    const ed = this.editor();
    if (!ed) return;
    const value = (e.target as HTMLSelectElement).value;
    if (!value) ed.chain().focus().unsetFontFamily().run();
    else ed.chain().focus().setFontFamily(value).run();
    (e.target as HTMLSelectElement).value = '';
    this.bump();
  }

  /** 字号选择。 */
  tbSize(e: Event): void {
    const ed = this.editor();
    if (!ed) return;
    const value = (e.target as HTMLSelectElement).value;
    if (!value) ed.chain().focus().unsetFontSize().run();
    else ed.chain().focus().setFontSize(value).run();
    (e.target as HTMLSelectElement).value = '';
    this.bump();
  }

  /** 块类型下拉。 */
  tbBlock(e: Event): void {
    const ed = this.editor();
    if (!ed) return;
    const value = (e.target as HTMLSelectElement).value;
    const c = () => ed.chain().focus();
    switch (value) {
      case 'p': c().setParagraph().run(); break;
      case 'h1': c().setHeading({ level: 1 }).run(); break;
      case 'h2': c().setHeading({ level: 2 }).run(); break;
      case 'h3': c().setHeading({ level: 3 }).run(); break;
      case 'h4': c().setHeading({ level: 4 }).run(); break;
      case 'quote': c().toggleBlockquote().run(); break;
      case 'code': c().toggleCodeBlock().run(); break;
      case 'ol': c().toggleOrderedList().run(); break;
      case 'ul': c().toggleBulletList().run(); break;
      case 'task': c().toggleTaskList().run(); break;
    }
    this.bump();
  }

  /** 列表缩进：sink / lift listItem（任务项按 taskItem 处理）。 */
  private sinkList(dir: 1 | -1): void {
    const ed = this.editor();
    if (!ed) return;
    const item = ed.isActive('taskItem') ? 'taskItem' : 'listItem';
    const chain = ed.chain().focus();
    if (dir === 1) chain.sinkListItem(item).run();
    else chain.liftListItem(item).run();
  }

  /** 事务后刷新激活态渲染（OnPush）。 */
  private bump(): void {
    this.editorTick.update((v) => v + 1);
  }

  /** 删除权限：仅评论作者本人或平台系统管理员（与查看页一致，服务端强校验）。 */
  canDelete(c: CommentRow): boolean {
    return c.authorUserId === this.store.me().userId || this.store.me().isSystemAdmin;
  }

  async deleteComment(c: CommentRow, e: Event): Promise<void> {
    e.stopPropagation();
    const pageId = this.ui.pageId();
    if (!pageId) return;
    await this.store.deleteComment(pageId, c.id);
  }

  /** 点击评论卡片：滚动到编辑器内对应锚点并闪烁高亮。 */
  flashAnchor(commentId: string): void {
    const el = this.editorHost().nativeElement.querySelector<HTMLElement>(`[data-comment-id="${commentId}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('is-flash');
    void el.offsetWidth; // 重启动画
    el.classList.add('is-flash');
  }

  toggleComments(): void {
    this.commentsOpen.update((v) => !v);
  }

  /* ------------------------------------------------------- 图片 / 文件上传 */
  /** 已选文件（选择/拖拽后先回显，点「开始上传」才真正上传） */
  readonly pickedImage = signal<File | null>(null);
  readonly pickedAttach = signal<File | null>(null);
  /** 链接弹窗 */
  readonly showLinkModal = signal(false);
  readonly linkUrl = signal('');
  readonly linkText = signal('');
  /** 状态标签弹窗 */
  readonly showStatusModal = signal(false);
  readonly statusText = signal('进行中');
  readonly statusColor = signal<'blue' | 'green' | 'red' | 'gray'>('blue');
  readonly statusColors: ReadonlyArray<readonly ['blue' | 'green' | 'red' | 'gray', string, string]> = [
    ['blue', '蓝（默认）', '#d0ebff'],
    ['green', '绿（完成）', '#d3f9d8'],
    ['red', '红（阻塞）', '#ffdeeb'],
    ['gray', '灰（停用）', '#e9ecef'],
  ];

  readonly pickedImageSize = computed(() => this.formatSize(this.pickedImage()?.size ?? 0));
  readonly pickedAttachSize = computed(() => this.formatSize(this.pickedAttach()?.size ?? 0));
  readonly statusColorLabel = computed(() => this.statusColors.find((c) => c[0] === this.statusColor())?.[1] ?? '');
  readonly linkExists = computed(() => {
    this.editorTick();
    return !!this.editor()?.isActive('link');
  });

  private formatSize(bytes: number): string {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  openImageModal(): void {
    this.pickedImage.set(null);
    this.showImageModal.set(true);
  }
  closeImageModal(): void {
    this.showImageModal.set(false);
    this.pickedImage.set(null);
    this.uploading.set(false);
  }
  onImagePicked(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0] ?? null;
    if (file && !file.type.startsWith('image/')) {
      this.ui.toast('请选择图片文件', 'error');
      return;
    }
    this.pickedImage.set(file);
    (e.target as HTMLInputElement).value = '';
  }
  onImageDrop(e: DragEvent): void {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0] ?? null;
    if (file && !file.type.startsWith('image/')) {
      this.ui.toast('请选择图片文件', 'error');
      return;
    }
    this.pickedImage.set(file);
  }
  async uploadImage(): Promise<void> {
    const file = this.pickedImage();
    const pageId = this.ui.pageId();
    if (!file || !pageId) return;
    this.uploading.set(true);
    const res = await this.store.uploadEditorFile(pageId, file);
    this.uploading.set(false);
    if (!res) return;
    this.editor()?.chain().focus().setImage({ src: res.url, alt: file.name }).run();
    this.closeImageModal();
    this.bump();
  }

  openAttachModal(): void {
    this.pickedAttach.set(null);
    this.showAttachModal.set(true);
  }
  closeAttachModal(): void {
    this.showAttachModal.set(false);
    this.pickedAttach.set(null);
    this.uploading.set(false);
  }
  onAttachPicked(e: Event): void {
    this.pickedAttach.set((e.target as HTMLInputElement).files?.[0] ?? null);
    (e.target as HTMLInputElement).value = '';
  }
  onAttachDrop(e: DragEvent): void {
    e.preventDefault();
    this.pickedAttach.set(e.dataTransfer?.files?.[0] ?? null);
  }
  async uploadAttach(): Promise<void> {
    const file = this.pickedAttach();
    const pageId = this.ui.pageId();
    if (!file || !pageId) return;
    this.uploading.set(true);
    const res = await this.store.uploadEditorFile(pageId, file);
    this.uploading.set(false);
    if (!res) return;
    // 文件不提供在线浏览：一律 download 链接（点击直接下载）
    this.editor()?.chain().focus().insertContent(`<a href="${res.url}" download="${res.fileName}">${res.fileName}</a>`).run();
    this.closeAttachModal();
    this.bump();
  }

  /* ------------------------------------------------------- 链接 / 状态（统一弹窗） */
  openLinkModal(): void {
    const ed = this.editor();
    this.linkText.set('');
    this.linkUrl.set(ed && ed.isActive('link') ? String(ed.getAttributes('link')['href'] ?? '') : '');
    this.showLinkModal.set(true);
  }
  closeLinkModal(): void {
    this.showLinkModal.set(false);
  }
  /** 提交链接：有选区文字 → setLink；无选区且填了显示文字 → 插入新链接。 */
  commitLink(): void {
    const ed = this.editor();
    const url = this.linkUrl().trim();
    if (!ed || !url) return;
    const safeUrl = url.replace(/"/g, '%22');
    const chain = ed.chain().focus().extendMarkRange('link');
    const text = this.linkText().trim();
    if (ed.state.selection.empty && text) {
      chain.insertContent(`<a href="${safeUrl}">${text.replace(/</g, '&lt;')}</a>`).run();
    } else {
      chain.setLink({ href: url }).run();
    }
    this.closeLinkModal();
    this.bump();
  }
  unlink(): void {
    const ed = this.editor();
    if (!ed) return;
    ed.chain().focus().extendMarkRange('link').unsetLink().run();
    this.closeLinkModal();
    this.bump();
  }

  openStatusModal(): void {
    this.statusText.set('进行中');
    this.statusColor.set('blue');
    this.showStatusModal.set(true);
  }
  closeStatusModal(): void {
    this.showStatusModal.set(false);
  }
  commitStatus(): void {
    const ed = this.editor();
    const text = this.statusText().trim();
    if (!ed || !text) return;
    ed.chain().focus().insertContent({ type: 'status', attrs: { text, color: this.statusColor() } }).run();
    this.closeStatusModal();
    this.bump();
  }

  /* ------------------------------------------------------- 页面选择器 */
  openPicker(mode: 'include' | 'pageLink'): void {
    this.pickerQuery.set('');
    this.showPicker.set(mode);
  }
  closePicker(): void {
    this.showPicker.set(null);
  }

  pickPage(p: PickerPage): void {
    const ed = this.editor();
    if (!ed) return;
    if (this.showPicker() === 'include') {
      ed.chain().focus().insertContent({ type: 'scrInclude', attrs: { target: p.title } }).run();
    } else {
      ed.chain().focus().insertContent(`<a data-page-id="${p.id}" data-title="${p.title}">${p.title}</a>`).run();
    }
    this.closePicker();
    this.bump();
  }

  /**
   * Include 块内容装载：返回目标页面正文的 HTML（内部滚动展示，max-height 320px）。
   * live 模式 TODO(api)：按 target 查 pageId → GET /pages/{pageId}/head → blocks 渲染 HTML；
   * mock 用演示正文保证块可见、可滚动；无目标查看权时服务端渲染「无权查看」。
   */
  private buildIncludeHtml(target: string): string {
    const esc = (v: string): string => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const title = esc(target || '目标页面');
    return [
      `<div class="scr-include__doc">`,
      `<h3>${title}</h3>`,
      `<p>目标页面的完整内容将在此处滚动展示（live 模式经 GET /pages/{pageId}/head 装载）。</p>`,
      `<p>本页汇总产品需求的整体范围与优先级，供空间成员对齐。覆盖空间与页面管理、块级编辑、评论与权限。</p>`,
      `<ul><li>块级评论锚点依赖稳定 blockId。</li><li>Include 区块内部可独立滚动，不撑开宿主文档。</li><li>目标页面更新后，由服务端重渲染最新内容。</li></ul>`,
      `<p>权限沿用目标页面的查看权限；无查看权时此块显示「无权查看」。</p>`,
      `</div>`,
    ].join('');
  }

  /** 工具栏激活态（配合模板 is-active）。 */
  isOn(kind: string): boolean {
    const ed = this.editor();
    if (!ed) return false;
    this.editorTick(); // 订阅选中态变化
    switch (kind) {
      case 'bold': return ed.isActive('bold');
      case 'italic': return ed.isActive('italic');
      case 'underline': return ed.isActive('underline');
      case 'strike': return ed.isActive('strike');
      case 'code': return ed.isActive('code');
      case 'link': return ed.isActive('link');
      case 'orderedList': return ed.isActive('orderedList');
      case 'bulletList': return ed.isActive('bulletList');
      case 'taskList': return ed.isActive('taskList');
      case 'codeBlock': return ed.isActive('codeBlock');
      case 'blockquote': return ed.isActive('blockquote');
      case 'superscript': return ed.isActive('superscript');
      case 'subscript': return ed.isActive('subscript');
      case 'highlight': return ed.isActive('highlight');
      case 'table': return ed.isActive('table');
      case 'alignLeft': return ed.isActive({ textAlign: 'left' });
      case 'alignCenter': return ed.isActive({ textAlign: 'center' });
      case 'alignRight': return ed.isActive({ textAlign: 'right' });
      case 'alignJustify': return ed.isActive({ textAlign: 'justify' });
      default: return false;
    }
  }

  /** 当前块类型（块类型下拉回显）。 */
  currentBlock(): string {
    const ed = this.editor();
    if (!ed) return 'p';
    this.editorTick();
    if (ed.isActive('heading', { level: 1 })) return 'h1';
    if (ed.isActive('heading', { level: 2 })) return 'h2';
    if (ed.isActive('heading', { level: 3 })) return 'h3';
    if (ed.isActive('heading', { level: 4 })) return 'h4';
    if (ed.isActive('blockquote')) return 'quote';
    if (ed.isActive('codeBlock')) return 'code';
    if (ed.isActive('orderedList')) return 'ol';
    if (ed.isActive('bulletList')) return 'ul';
    if (ed.isActive('taskList')) return 'task';
    return 'p';
  }

  /**
   * TipTap JSON → 02 §3.6 块模型：顶层 Node 各为一个块。
   * TODO(api)：live 保存应传 { version, blocks }；加载时由后端 blocks 反向渲染为 TipTap content。
   */
  serializeBlocks(): Array<{ blockId: string; type: string; attrs?: Record<string, unknown>; content: string }> {
    const ed = this.editor();
    if (!ed) return [];
    const json = ed.getJSON();
    const walk = (nodes: any[] | undefined): Array<{ blockId: string; type: string; attrs?: Record<string, unknown>; content: string }> =>
      (nodes ?? []).map((n) => ({
        blockId: uuid(),
        type: n.type ?? 'paragraph',
        attrs: n.attrs && Object.keys(n.attrs).length ? n.attrs : undefined,
        content: textOf(n),
      }));
    return walk(json.content);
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
    // 409 冲突时 details.blockDiff 渲染进下方冲突弹窗（store 已处理分支）。
    const result = await this.store.saveDraft(pageId, this.store.page().version, this.serializeBlocks());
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

/** 递归取 TipTap 节点纯文本（块 content 字段用）。 */
function textOf(node: any): string {
  if (!node) return '';
  if (node.type === 'text') return String(node.text ?? '');
  return (node.content ?? []).map(textOf).join('');
}

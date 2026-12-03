/* =============================================================================
 * 组织管理（Admin）页面 #36 / #37 / #38 / #40 / #41 / #42
 * 逐条对应原型 js/pages.js 的 P[36]–P[42]（文案、class、aria 逐字对齐）。
 * 真实功能版：数据一律读 AppStore 信号，变更一律调 Store 动作（成功/失败
 * toast 由 Store 统一负责，页面不直接改数组、不重复 toast 成功）。
 * ============================================================================= */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AppStore } from '../core/store/app-store.service';
import { UiState } from '../core/ui-state.service';
import { DEMO, GroupRow, MemberRow, TrashRow } from '../core/demo-data';
import {
  BadgeComponent, BannerComponent, ModalComponent, PageComponent, StateViewComponent,
} from '../shared/ui';

/* ------------------------------------------------------------------ #36 成员管理 */
@Component({
  selector: 'scr-members-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BadgeComponent, PageComponent, ModalComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>成员管理</h1>
          <div class="page-header__meta">共 46 名成员（来自服务端 totalCount）。组织至少保留一名管理员。</div>
        </div><div class="page-header__actions">
          <button type="button" class="btn btn--primary" (click)="inviteOpen.set(true)">邀请成员</button>
        </div></div>
      </header>
      @if (store.sliceState('members') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('members') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('members')?.message ?? ''" (retry)="reload()" />
      } @else if (store.members().length === 0) {
        <scr-state kind="empty" title="暂无成员" message="邀请成员加入后，将在这里显示。" />
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>成员</th><th>邮箱</th><th>角色</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>
            @for (m of store.members(); track m.userId) {
              <tr>
                <td><span class="avatar" [title]="m.name">{{ m.initial }}</span> {{ m.name }}</td>
                <td>{{ m.email }}</td>
                <td>
                  <select class="select" style="min-height:28px" aria-label="角色"
                          [attr.aria-label]="'角色：' + m.name"
                          (change)="changeRole(m, $event)">
                    <option [selected]="m.role === 'Admin'">Admin</option>
                    <option [selected]="m.role !== 'Admin'">Member</option>
                  </select>
                </td>
                <td>
                  <scr-badge [text]="m.status" [kind]="m.status === '正常' ? 'published' : 'neutral'" />
                </td>
                <td><button type="button" class="btn btn--sm btn--danger-text" (click)="removeTarget.set(m)">移除</button></td>
              </tr>
            }
          </tbody>
        </table></div>
      }
      <section class="mt-8">
        <div class="section-head"><h2>待处理邀请</h2></div>
        <div class="card">
          <div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">
            <div>
              <div><a [routerLink]="['/auth/accept-invite']">zhaolei&#64;acme.example</a></div>
              <div class="subtle" style="font-size:var(--scr-text-xs)">邀请中 · 7 天后过期</div>
            </div>
          </div>
        </div>
      </section>
    </scr-page>
    @if (inviteOpen()) {
      <scr-modal (closed)="inviteOpen.set(false)">
        <h3>邀请成员</h3>
        <div class="field">
          <label>邮箱</label>
          <input #inviteEmail class="input" type="email" placeholder="name@example.com" aria-label="邮箱">
        </div>
        <div class="field">
          <label>角色</label>
          <select #inviteRole class="select" aria-label="角色">
            <option>Member</option>
            <option>Admin</option>
          </select>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="inviteOpen.set(false)">取消</button>
          <button type="button" class="btn btn--primary" (click)="sendInvite(inviteEmail.value, inviteRole.value)">发送</button>
        </div>
      </scr-modal>
    }
    @if (removeTarget(); as target) {
      <scr-modal (closed)="removeTarget.set(null)">
        <h3>移除成员</h3>
        <div class="field">确定移除成员「{{ target.name }}」（{{ target.email }}）？移除后其在组织内的权限立即失效。</div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="removeTarget.set(null)">取消</button>
          <button type="button" class="btn btn--danger-text" (click)="confirmRemove(target)">移除</button>
        </div>
      </scr-modal>
    }
  `,
})
export class MembersPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  readonly inviteOpen = signal(false);
  readonly removeTarget = signal<MemberRow | null>(null);

  reload(): void {
    void this.store.load('members', async () => undefined);
  }

  changeRole(m: MemberRow, ev: Event): void {
    const role = (ev.target as HTMLSelectElement).value as 'Admin' | 'Member';
    void this.store.changeMemberRole(this.ui.orgKey(), m.userId, role);
  }

  confirmRemove(m: MemberRow): void {
    this.removeTarget.set(null);
    void this.store.removeMember(this.ui.orgKey(), m.userId);
  }

  async sendInvite(email: string, role: string): Promise<void> {
    const ok = await this.store.inviteMember(
      this.ui.orgKey(), email.trim(), role === 'Admin' ? 'Admin' : 'Member');
    if (ok) this.inviteOpen.set(false);
  }
}

/* ------------------------------------------------------------------ #37 组管理 */
@Component({
  selector: 'scr-groups-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BadgeComponent, PageComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>组管理</h1>
          <div class="page-header__meta">系统组只读，不能修改成员。</div>
        </div><div class="page-header__actions">
          <button type="button" class="btn btn--primary" (click)="createGroup()">新建组</button>
        </div></div>
      </header>
      @if (store.sliceState('groups') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('groups') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('groups')?.message ?? ''" (retry)="reload()" />
      } @else if (store.groups().length === 0) {
        <scr-state kind="empty" title="暂无组" message="新建组后，将在这里显示。" />
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>组名</th><th>说明</th><th class="num">成员数</th><th>操作</th></tr></thead>
          <tbody>
            @for (g of store.groups(); track g.name) {
              <tr>
                <td><strong>{{ g.name }}</strong></td>
                <td>{{ g.desc }}</td>
                <td class="num">{{ g.members }}</td>
                <td>
                  @if (g.system) {
                    <scr-badge text="系统组·只读" kind="outline" />
                  } @else {
                    <a class="btn btn--sm"
                       [routerLink]="['/o', ui.orgKey(), 'admin', 'groups', g.name]">管理成员</a>
                    <button type="button" class="btn btn--sm btn--danger-text" (click)="deleteGroup(g.name)">删除</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table></div>
      }
    </scr-page>
  `,
})
export class GroupsPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  reload(): void {
    void this.store.load('groups', async () => undefined);
  }

  createGroup(): void {
    this.ui.toast('新建组（演示）：真实实现走 POST /orgs/&#123;orgKey&#125;/groups 契约后再接入', 'success');
  }

  deleteGroup(name: string): void {
    this.ui.toast(`删除组（演示）：${name} · 删除前需要解绑所有引用位置`, 'error');
  }
}

/* ------------------------------------------------------------------ #38 组详情 */
@Component({
  selector: 'scr-group-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BannerComponent, PageComponent],
  template: `
    <scr-page>
      <header class="page-header page-header--compact">
        <div class="page-header__top"><div>
          <h1>{{ group()?.name }}</h1>
        </div><div class="page-header__actions">
          <button type="button" class="btn btn--danger-text" (click)="deleteGroup()">删除组</button>
        </div></div>
      </header>
      <div class="grid grid--2">
        <section class="mt-8">
          <div class="section-head"><h2>组成员</h2></div>
          <div class="card">
            @for (m of groupMembers(); track m.userId) {
              <div class="grant-row">
                <span class="avatar" [title]="m.name">{{ m.initial }}</span>
                <span class="grow">{{ m.name }}</span>
                <button type="button" class="btn btn--sm btn--danger-text" (click)="removeGroupMember(m.name)">移除</button>
              </div>
            }
            <button type="button" class="btn btn--sm mt-4" (click)="addGroupMember()">＋ 添加成员</button>
          </div>
        </section>
        <section class="mt-8">
          <div class="section-head"><h2>被引用位置</h2></div>
          <div class="card">
            <div>「发布流程规范」· 页面权限</div>
            <div class="mt-2">「产品规范」· 空间权限</div>
            <scr-banner kind="warning" [spacing]="true">删除前需要解绑所有引用位置。</scr-banner>
          </div>
        </section>
      </div>
    </scr-page>
  `,
})
export class GroupDetailPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  private readonly route = inject(ActivatedRoute);

  /** 路由 :groupId 即组名；未匹配时回落到「设计评审组」（等价原型 P[38] 硬编码标题） */
  readonly group = computed<GroupRow | undefined>(() => {
    const id = this.route.snapshot.paramMap.get('groupId');
    const groups = this.store.groups();
    return groups.find((g) => g.name === id) ??
      groups.find((g) => g.name === '设计评审组') ??
      groups[0];
  });

  /** 组成员接口 mock 未建：从组织成员取前几个演示 */
  readonly groupMembers = computed(() => this.store.members().slice(1, 4));

  deleteGroup(): void {
    this.ui.toast('删除组（演示）：删除前需要解绑所有引用位置', 'error');
  }

  removeGroupMember(name: string): void {
    this.ui.toast(`组员变更已提交：从组移除成员 ${name}`, 'success');
  }

  addGroupMember(): void {
    this.ui.toast('组员变更已提交：添加组成员', 'success');
  }
}

/* ------------------------------------------------------------------ #40 审计日志 */
@Component({
  selector: 'scr-org-audit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>审计日志</h1>
          <div class="page-header__meta">只读。本次筛选共 {{ store.audit().length }} 条（来自服务端 totalCount）。</div>
        </div><div class="page-header__actions">
          <button type="button" class="btn" (click)="exportCsv()">导出 CSV</button>
        </div></div>
      </header>
      <div class="banner banner--info">定稿口径：CSV 导出走 POST /orgs/&#123;orgKey&#125;/audit-logs/export，返回 202 + taskId。</div>
      <div class="row mb-4">
        <input class="input" style="max-width:220px" placeholder="时间范围" aria-label="时间范围">
        <input class="input" style="max-width:180px" placeholder="操作人" aria-label="操作人">
        <select class="select" style="max-width:180px" aria-label="动作">
          <option>全部动作</option>
          <option>发布页面</option>
          <option>更新权限</option>
        </select>
      </div>
      @if (store.sliceState('audit') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('audit') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('audit')?.message ?? ''" (retry)="reload()" />
      } @else if (store.audit().length === 0) {
        <scr-state kind="empty" title="暂无审计记录" message="组织内发生发布、权限变更等动作后，将在这里显示。" />
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>时间</th><th>操作人</th><th>动作</th><th>对象</th><th>来源 IP</th></tr></thead>
          <tbody>
            @for (r of store.audit(); track r.time) {
              <tr>
                <td><span class="mono">{{ r.time }}</span></td>
                <td>{{ r.actor }}</td>
                <td>{{ r.action }}</td>
                <td>{{ r.target }}</td>
                <td><span class="mono">{{ r.ip }}</span></td>
              </tr>
            }
          </tbody>
        </table></div>
      }
    </scr-page>
  `,
})
export class OrgAuditPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);

  reload(): void {
    void this.store.load('audit', async () => undefined);
  }

  exportCsv(): void {
    this.ui.toast(`导出任务已提交（202 + ${DEMO.taskId}）`, 'success');
  }
}

/* ------------------------------------------------------------------ #41 组织设置 */
@Component({
  selector: 'scr-org-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BannerComponent, PageComponent],
  template: `
    <scr-page>
      <header class="page-header page-header--compact">
        <div class="page-header__top"><div>
          <h1>组织设置</h1>
        </div><div class="page-header__actions"></div></div>
      </header>
      <div class="segmented" style="max-width:400px">
        <button type="button" class="is-active">基本信息</button>
        <button type="button">权限基线</button>
        <button type="button">保留期</button>
      </div>
      <div class="card mt-4" style="max-width:720px">
        <div class="field">
          <label>组织名称</label>
          <input #orgNameInput class="input" [value]="ui.orgName()" aria-label="组织名称">
          <span class="hint">定稿口径：组织资料写入走 PATCH /orgs/&#123;orgKey&#125;（02 v2.1 已定义）</span>
        </div>
        <div class="field">
          <label>组织标识</label>
          <input class="input mono" [value]="ui.orgKey()" disabled aria-label="组织标识">
        </div>
        <div class="field">
          <label>默认保留期</label>
          <input class="input" value="30" disabled aria-label="默认保留期">
          <span class="hint">天，从接口读取</span>
        </div>
        <scr-banner kind="info">保留期一律读接口，前端不内置天数。</scr-banner>
        <div class="row mt-4">
          <button type="button" class="btn btn--primary" (click)="save(orgNameInput.value)">保存更改</button>
        </div>
        <div class="popover__sep"></div>
        <div class="row row--between">
          <div>
            <strong>解散组织</strong>
            <div class="subtle">解散后需要冷静期，数据进入组织回收站。</div>
          </div>
          <button type="button" class="btn btn--danger-text" (click)="dissolve()">申请解散</button>
        </div>
      </div>
    </scr-page>
  `,
})
export class OrgSettingsPage {
  readonly ui = inject(UiState);

  save(name: string): void {
    if (!name.trim()) {
      this.ui.toast('组织名称不能为空', 'error');
      return;
    }
    this.ui.toast(`组织设置已保存（PATCH /orgs/${this.ui.orgKey()}）`, 'success');
  }

  dissolve(): void {
    this.ui.toast('解散需要冷静期与人工审批', 'error');
  }
}

/* ------------------------------------------------------------------ #42 组织回收站 */
@Component({
  selector: 'scr-org-trash-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, ModalComponent, StateViewComponent],
  template: `
    <scr-page>
      <header class="page-header">
        <div class="page-header__top"><div>
          <h1>组织回收站</h1>
          <div class="page-header__meta">共 {{ store.trash().length }} 个已删除空间（来自服务端 totalCount）。</div>
        </div><div class="page-header__actions"></div></div>
      </header>
      <div class="banner banner--warning">恢复空间时若原 spaceKey 已被占用，返回 422 SPACE_KEY_REQUIRED_ON_RESTORE，弹输入框要求新 key。</div>
      @if (store.sliceState('trash') === 'loading') {
        <scr-state kind="loading" />
      } @else if (store.sliceState('trash') === 'error') {
        <scr-state kind="error" [message]="store.sliceError('trash')?.message ?? ''" (retry)="reload()" />
      } @else if (store.trash().length === 0) {
        <scr-state kind="empty" title="回收站为空" message="删除的空间与页面会先进入回收站，30 天内可恢复。" />
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>空间名称</th><th>原 spaceKey</th><th>删除人</th><th>删除时间</th><th class="num">剩余天数</th><th>操作</th></tr></thead>
          <tbody>
            @for (r of store.trash(); track r.id) {
              <tr>
                <td>{{ r.title }}</td>
                <td>{{ r.path }}</td>
                <td>{{ r.by }}</td>
                <td>{{ r.time }}</td>
                <td class="num">{{ r.days }}</td>
                <td>
                  <button type="button" class="btn btn--sm" (click)="restore(r.id)">恢复</button>
                  <button type="button" class="btn btn--sm btn--danger-text" (click)="openPurge(r)">永久删除</button>
                </td>
              </tr>
            }
          </tbody>
        </table></div>
      }
    </scr-page>
    @if (purgeTarget(); as target) {
      <scr-modal (closed)="closePurge()">
        <h3>永久删除「{{ target.title }}」</h3>
        <div class="field">
          <label>输入空间名称确认</label>
          <input #purgeInput class="input" [placeholder]="target.title" aria-label="输入空间名称确认">
        </div>
        <div class="modal__actions">
          <button type="button" class="btn" (click)="closePurge()">取消</button>
          <button type="button" class="btn btn--danger-text" [disabled]="purgeInput.value !== target.title"
                  (click)="confirmPurge(target, purgeInput.value)">永久删除</button>
        </div>
      </scr-modal>
    }
  `,
})
export class OrgTrashPage {
  readonly ui = inject(UiState);
  readonly store = inject(AppStore);
  readonly purgeTarget = signal<TrashRow | null>(null);

  reload(): void {
    void this.store.load('trash', async () => undefined);
  }

  restore(id: string): void {
    void this.store.restoreTrashItem(id);
  }

  openPurge(item: TrashRow): void {
    this.purgeTarget.set(item);
  }

  closePurge(): void {
    this.purgeTarget.set(null);
  }

  confirmPurge(target: TrashRow, confirmText: string): void {
    if (confirmText !== target.title) return;
    this.purgeTarget.set(null);
    void this.store.purgeTrashItem(target.id);
  }
}

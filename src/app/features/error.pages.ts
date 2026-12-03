/* =============================================================================
 * 错误落点（#48–#49）—— 无权访问 / 内容不存在。
 * 逐条对应原型 pages.js P[48]–P[49] landing 结构（form-narrow / form-card）。
 * 规范：不显示对象标题（避免通过错误页探测资源是否存在）。
 * 按钮：切换组织 → /orgs；返回组织主页 → /o/{ui.orgKey()}/home；搜索 → /o/{ui.orgKey()}/search。
 * NotFound 支持 ActivatedRoute query 的 title 覆盖（缺省仍为「内容不存在」）。
 * ============================================================================= */
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { UiState } from '../core/ui-state.service';

/** #48/#49 共用落点卡：图形符 + 标题 + 说明 + 按钮组（ng-content） */
@Component({
  selector: 'scr-error-landing',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="form-narrow">
      <div class="form-card" style="text-align:center">
        <div class="empty-state__art" aria-hidden="true">{{ art() }}</div>
        <h1 class="mt-4">{{ title() }}</h1>
        <p class="form-card__sub">{{ message() }}</p>
        <div class="row" style="justify-content:center;flex-wrap:wrap"><ng-content /></div>
      </div>
    </div>
  `,
})
export class ErrorLanding {
  readonly art = input.required<string>();
  readonly title = input.required<string>();
  readonly message = input.required<string>();
}

@Component({
  selector: 'scr-forbidden-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ErrorLanding, RouterLink],
  template: `
    <scr-error-landing art="⊘" title="无权访问" message="你没有查看此内容的权限。此页面不显示对象标题。">
      <a class="btn btn--primary" routerLink="/orgs">切换组织</a>
      <a class="btn" [routerLink]="['/o', ui.orgKey(), 'home']">返回组织主页</a>
    </scr-error-landing>
  `,
})
export class ForbiddenPage {
  protected readonly ui = inject(UiState);
}

@Component({
  selector: 'scr-not-found-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ErrorLanding, RouterLink],
  template: `
    <scr-error-landing art="?" [title]="title()" message="内容不存在、已删除，或链接指向其他组织。">
      <a class="btn btn--primary" [routerLink]="['/o', ui.orgKey(), 'home']">返回组织主页</a>
      <a class="btn" [routerLink]="['/o', ui.orgKey(), 'search']">搜索</a>
    </scr-error-landing>
  `,
})
export class NotFoundPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly ui = inject(UiState);

  /** 支持通过 query（?title=…）覆盖标题；未传时保持原型文案。 */
  protected readonly title = computed(() => this.route.snapshot.queryParamMap.get('title') ?? '内容不存在');
}

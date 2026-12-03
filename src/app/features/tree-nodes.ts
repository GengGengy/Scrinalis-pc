import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TreeNode } from '../core/demo-data';
import { UiState } from '../core/ui-state.service';
import { IconComponent } from '../shared/ui';

/* 页面树（递归）：多级展开 + 展开态持久化；拖拽约束见 03 v2.3 §3.3（后续接 CDK） */
@Component({
  selector: 'scr-tree-nodes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  template: `
    @for (node of nodes(); track node.id) {
      <li role="none">
        <div class="tree__row" role="treeitem" tabindex="0"
             [attr.aria-level]="depth() + 1"
             [attr.aria-expanded]="node.children.length ? ui.isExpanded(node.id) : null"
             [class.is-selected]="node.id === ui.pageId()"
             [attr.aria-current]="node.id === ui.pageId() ? 'page' : null">
          @if (node.children.length) {
            <button class="tree__toggle" [class.is-open]="ui.isExpanded(node.id)" type="button"
                    (click)="ui.toggleExpanded(node.id)"
                    [attr.aria-label]="ui.isExpanded(node.id) ? '折叠子页面' : '展开子页面'">
              <scr-icon name="chevron" />
            </button>
          } @else {
            <span class="tree__leaf"></span>
          }
          <span class="tree__icon"><scr-icon [name]="node.icon" /></span>
          <a class="tree__title" [routerLink]="pageUrl(node.id)" [title]="node.title">{{ node.title }}</a>
          @if (node.badge) { <span class="tree__badge">{{ node.badge }}</span> }
        </div>
        @if (node.children.length && ui.isExpanded(node.id)) {
          <ul class="tree__children">
            <scr-tree-nodes [nodes]="node.children" [depth]="depth() + 1" />
          </ul>
        }
      </li>
    }
  `,
})
export class TreeNodesComponent {
  readonly ui = inject(UiState);
  readonly nodes = input.required<TreeNode[]>();
  readonly depth = input<number>(0);
  pageUrl(id: string): string {
    return `/o/${this.ui.orgKey()}/spaces/${this.ui.spaceKey()}/pages/${id}`;
  }
}

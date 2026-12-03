/* =============================================================================
 * 共享 UI 部件 —— 图标、徽标、页头、三态容器、横幅、高亮片段、通用弹窗
 * 样式类名与原型 app.css 完全一致（tokens 变量驱动，无 HEX/随手 px）。
 *
 * ⚠️ 图标实现说明：icon path 是静态常量，经 DomSanitizer.bypassSecurityTrustHtml
 *    注入 <svg>。Angular 默认 innerHTML 净化会剥掉 <path>/<circle>，
 *    导致图标不可见 —— 这是修复，不是绕过安全边界（内容为编译期常量）。
 * ============================================================================= */
import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

/** 图标注册表：键与原型 H.icon / 页面引用对齐。 */
const ICON_PATHS: Record<string, string> = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  star: '<path d="M12 3l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6L3.3 9.4l6-.9z"/>',
  doc: '<path d="M6 2h8l4 4v16H6z"/><path d="M14 2v5h5"/>',
  tree: '<path d="M5 4h7v6H5zM5 14h7v6H5zM15 7h4M15 17h4M12 7h3M12 17h3"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  'chevron-down': '<path d="M6 9l6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  shield: '<path d="M12 2l8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  edit: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="M13 7l4 4"/>',
  comment: '<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/>',
  attachment: '<path d="M21 12l-8.5 8.5a5 5 0 0 1-7-7L13 5a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  archive: '<path d="M3 4h18v5H3zM5 9v11h14V9M9 13h6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  move: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="M5 13l4 4L19 7"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 21h16"/>',
  upload: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 21h16"/>',
  restore: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
  group: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5c3 .3 5 2 5 4.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M12 11v6"/>',
  warning: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M19 13v7H4V5h7"/>',
  pin: '<path d="M12 21s-7-6.5-7-11a7 7 0 0 1 14 0c0 4.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
  drag: '<circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/>',
  /* ---- 编辑器工具栏（feather 风格，stroke 1.8，viewBox 24）---- */
  'tb-bold': '<path d="M7 4h6.5a3.5 3.5 0 0 1 0 7H7zM7 11h7.5a3.5 3.5 0 0 1 0 7H7z"/>',
  'tb-italic': '<line x1="18" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="6" y2="20"/><line x1="14.5" y1="4" x2="9.5" y2="20"/>',
  'tb-underline': '<path d="M6 4v6a6 6 0 0 0 12 0V4"/><path d="M5 20h14"/>',
  'tb-strike': '<path d="M17 5h-7a3.5 3.5 0 0 0 0 7h4a3.5 3.5 0 0 1 0 7H6"/><path d="M4 12h16"/>',
  'tb-code': '<path d="M16 18l6-6-6-6"/><path d="M8 6l-6 6 6 6"/>',
  'tb-code-block': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 10l-2 2 2 2M15 10l2 2-2 2"/>',
  'tb-sup': '<path d="M13 20l-7-9M6 20l7-9"/><path d="M16.5 7h4.5l-4.5 5h4.5"/>',
  'tb-sub': '<path d="M13 5l-7 9M6 5l7 9"/><path d="M16.5 16h4.5l-4.5 5h4.5"/>',
  'tb-clear': '<path d="M12 4l7 7-6.5 6.5a2 2 0 0 1-2.8 0L5 12.7a2 2 0 0 1 0-2.8z"/><path d="M6 21h13"/>',
  'tb-list-ul': '<line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  'tb-list-ol': '<line x1="10" y1="6" x2="20" y2="6"/><line x1="10" y1="12" x2="20" y2="12"/><line x1="10" y1="18" x2="20" y2="18"/><path d="M4 5h1.5v4M3 10.5h3M3 16h3l-3 3.5h3"/>',
  'tb-task': '<rect x="3" y="4" width="7" height="7" rx="1.5"/><path d="M5 7.5l1.5 1.5L9 6"/><rect x="3" y="13" width="7" height="7" rx="1.5"/><path d="M14 6.5h7M14 17.5h7"/>',
  'tb-quote': '<path d="M11 6H6v5h4c0 3-1 4.7-3.5 5.5"/><path d="M19 6h-5v5h4c0 3-1 4.7-3.5 5.5"/>',
  'tb-align-left': '<path d="M4 6h16M4 12h10M4 18h16"/>',
  'tb-align-center': '<path d="M4 6h16M7 12h10M4 18h16"/>',
  'tb-align-right': '<path d="M4 6h16M10 12h10M4 18h16"/>',
  'tb-align-justify': '<path d="M4 6h16M4 12h16M4 18h16"/>',
  'tb-indent': '<path d="M4 6h16M10 12h10M10 18h10"/><path d="M7 9l3 3-3 3"/>',
  'tb-outdent': '<path d="M4 6h16M10 12h10M10 18h10"/><path d="M10 9l-3 3 3 3"/>',
  'tb-link': '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.6"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12.2 19"/>',
  'tb-image': '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  'tb-table': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M9 9.5V20M15 9.5V20M3 14.8h18"/>',
  'tb-hr': '<path d="M3 12h18"/><path d="M9 5h6M9 19h6"/>',
  'tb-callout': '<path d="M4 5h16v11H10l-4 4v-4H4z"/><path d="M12 8.5v3M12 13.5h.01"/>',
  'tb-status': '<circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/><circle cx="12" cy="12" r="3.5"/>',
  'tb-details': '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9l2.5 2.5L8 14M13 14h4M13 10h4"/>',
  'tb-toc': '<path d="M4 6h9M4 12h9M4 18h9"/><path d="M16.5 6h3.5M16.5 12h3.5M16.5 18h3.5"/>',
  'tb-include': '<rect x="3" y="4" width="18" height="6.5" rx="1.5"/><rect x="3" y="13.5" width="18" height="6.5" rx="1.5"/><path d="M12 10.5v3"/>',
  'tb-undo': '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  'tb-redo': '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  'tb-color': '<path d="M6 15l5-11 5 11M8 10.5h6"/><rect x="4" y="19" width="16" height="2.6" rx="1" fill="currentColor" stroke="none"/>',
  'tb-highlight': '<path d="M13 3l5 5-8 8H5v-5z"/><path d="M4 21h16"/>',
  'tb-font': '<path d="M5 19l6-15 6 15M7.5 13.5h7"/><path d="M17 4h4"/>',
  'tb-plus-row': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 8v8M8 12h8"/>',
  'tb-attach': '<path d="M21 12l-8.5 8.5a5 5 0 0 1-7-7L13 5a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7"/>',
};

@Component({
  selector: 'scr-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" [innerHTML]="safePath"></svg>`,
})
export class IconComponent {
  private readonly sanitizer = inject(DomSanitizer);
  readonly name = input<string>('doc');
  get safePath(): SafeHtml {
    const raw = ICON_PATHS[this.name()] ?? ICON_PATHS['doc'];
    return this.sanitizer.bypassSecurityTrustHtml(raw);
  }
}

@Component({
  selector: 'scr-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge badge--{{ kind() }}">{{ text() }}</span>`,
})
export class BadgeComponent {
  readonly text = input.required<string>();
  readonly kind = input<string>('neutral');
}

/** 页面容器（对应原型 wrap()：read 窄栏 / wide 全宽） */
@Component({
  selector: 'scr-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page-wrap"
    [class.page-wrap--read]="mode() === 'read'"
    [class.page-wrap--wide]="mode() === 'wide'"><ng-content /></div>`,
})
export class PageComponent {
  readonly mode = input<'' | 'read' | 'wide'>('');
}

/** 三态容器（加载 / 空 / 错误），样式类取自原型 state-view（§5.4.1） */
@Component({
  selector: 'scr-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (kind() === 'loading') {
      <div class="state-view"><div class="skeleton">
        @for (w of skeletonWidths; track $index) {
          <div class="skeleton__row" [style.width.%]="w"></div>
        }
      </div></div>
    } @else if (kind() === 'empty') {
      <div class="empty-state">
        <div class="empty-state__art" aria-hidden="true">{{ art() }}</div>
        <h3>{{ title() }}</h3>
        <p>{{ message() }}</p>
        <ng-content />
      </div>
    } @else if (kind() === 'error') {
      <div class="error-state">
        <h3>加载失败</h3>
        <p>{{ message() || '内容暂时不可用' }}</p>
        <button class="btn" type="button" (click)="retry.emit()">重试</button>
        <details><summary>诊断信息</summary><div class="mono">{{ code() }} · {{ trace() }}</div></details>
      </div>
    } @else {
      <ng-content />
    }
  `,
})
export class StateViewComponent {
  readonly kind = input<'' | 'loading' | 'empty' | 'error'>('');
  readonly art = input<string>('◌');
  readonly title = input<string>('暂无内容');
  readonly message = input<string>('');
  readonly code = input<string>('');
  readonly trace = input<string>('');
  readonly retry = output<void>();
  protected readonly skeletonWidths = [70, 80, 60, 90, 75, 65, 85, 70];
}

/** 搜索高亮片段：仅解析 <mark>…</mark> 并安全渲染（03 v2.3 §8.1-18g 等价实现） */
@Component({
  selector: 'scr-snippet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (seg of segments; track $index) {
      @if (seg.mark) { <mark>{{ seg.text }}</mark> } @else { <span>{{ seg.text }}</span> }
    }
  `,
})
export class SnippetComponent {
  readonly html = input.required<string>();
  get segments(): { text: string; mark: boolean }[] {
    const parts: { text: string; mark: boolean }[] = [];
    const re = /<mark>(.*?)<\/mark>/g;
    let last = 0;
    let m: RegExpExecArray | null;
    const src = this.html();
    while ((m = re.exec(src))) {
      if (m.index > last) parts.push({ text: src.slice(last, m.index), mark: false });
      parts.push({ text: m[1], mark: true });
      last = m.index + m[0].length;
    }
    if (last < src.length) parts.push({ text: src.slice(last), mark: false });
    return parts;
  }
}

/** 提示横幅（banner--info / warning / danger / success） */
@Component({
  selector: 'scr-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="banner banner--{{ kind() }}" [class.mt-4]="spacing()">
      @if (title()) { <strong>{{ title() }}</strong> }
      <ng-content />
    </div>
  `,
})
export class BannerComponent {
  readonly kind = input<'info' | 'warning' | 'danger' | 'success'>('info');
  readonly title = input<string>('');
  readonly spacing = input<boolean>(false);
}

/**
 * 通用弹窗。定位三重保险：
 * ① backdrop 用 position:fixed + grid 居中（styles.scss）；
 * ② 组件内禁止任何滚动祖先裁剪 —— backdrop 由 provideAnimations 前提下的
 *    `.modal-backdrop` 全局样式保证 z-index:150；
 * ③ 如页面在滚动容器内使用，请把 <scr-modal> 放在页面模板根部（不在表格/卡片内）。
 */
@Component({
  selector: 'scr-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-backdrop" (click)="closed.emit()">
      <div class="modal" [class.modal--wide]="wide()" role="dialog" aria-modal="true"
        (click)="$event.stopPropagation()">
        <ng-content />
      </div>
    </div>
  `,
})
export class ModalComponent {
  readonly wide = input<boolean>(false);
  readonly closed = output<void>();
}

/**
 * 全屏看图（lightbox）：正文图片点击后进入全屏浏览（深色遮罩 + 居中大图 + 原始尺寸说明）。
 * 点击遮罩 / 图片 / 关闭按钮或按 Esc 关闭。
 */
@Component({
  selector: 'scr-lightbox',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="lightbox-backdrop" (click)="closed.emit()" role="dialog" aria-modal="true" aria-label="图片全屏浏览">
      <img [src]="src()" [alt]="alt()" (click)="closed.emit()" />
      <button type="button" class="lightbox-close" aria-label="关闭全屏浏览" (click)="closed.emit()">✕</button>
    </div>
  `,
})
export class LightboxComponent {
  readonly src = input.required<string>();
  readonly alt = input<string>('');
  readonly closed = output<void>();
}

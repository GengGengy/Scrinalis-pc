import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { DetailsNode } from './space.pages';

describe('DetailsNode 折叠块', () => {
  it('点击标题展开/收起', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const editor = new Editor({
      element: host,
      extensions: [StarterKit, DetailsNode],
      content: '<p>前文</p><details><summary>验收关注点</summary><div><p>块级评论锚点依赖稳定 blockId。</p></div></details>',
    });
    const node = host.querySelector('.scr-details') as HTMLElement;
    expect(node, 'NodeView 应渲染 div.scr-details').toBeTruthy();
    const summary = node.querySelector('.scr-details__summary') as HTMLElement;
    const body = node.querySelector('.scr-details__body') as HTMLElement;
    expect(body.style.display).toBe('none');

    summary.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(node.classList.contains('is-open')).toBe(true);
    expect(body.style.display).toBe('');

    summary.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(node.classList.contains('is-open')).toBe(false);
    expect(body.style.display).toBe('none');

    // attrs.open 同步（保存契约）
    const doc = editor.getJSON();
    const details = (doc.content as any[]).find((n) => n.type === 'scrDetails');
    expect(details.attrs.open).toBe(false);
    editor.destroy();
  });
});

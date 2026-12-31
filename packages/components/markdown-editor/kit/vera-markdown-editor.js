/**
 * @vera-components/markdown-editor 0.2.6
 *
 * <vera-markdown-editor>: a Markdown editor over the textarea you write.
 * How it looks is `static styles`, here. What it does is @vera-components/markdown-editor/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/markdown-editor/behavior';

export class VeraMarkdownEditor extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
    }
  `;
}

if (!customElements.get('vera-markdown-editor')) customElements.define('vera-markdown-editor', VeraMarkdownEditor);

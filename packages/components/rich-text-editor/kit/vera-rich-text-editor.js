/**
 * @vera-components/rich-text-editor 0.2.4
 *
 * <vera-rich-text-editor>: a rich text editor over the textarea you write.
 * How it looks is `static styles`, here. What it does is @vera-components/rich-text-editor/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/rich-text-editor/behavior';

export class VeraRichTextEditor extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
    }
  `;
}

if (!customElements.get('vera-rich-text-editor')) customElements.define('vera-rich-text-editor', VeraRichTextEditor);

/**
 * @vera-components/code-editor 0.1.5
 *
 * <vera-code-editor>: A code editor over your own textarea.
 * Its look comes with its behavior; `static styles`, here, begins empty. What it does is @vera-components/code-editor/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/code-editor/behavior';

export class VeraCodeEditor extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
    }
  `;
}

if (!customElements.get('vera-code-editor')) customElements.define('vera-code-editor', VeraCodeEditor);

/**
 * @vera-components/format-number 0.1.2
 *
 * <vera-format-number>: The author's own <data value>, written as a currency, a unit, a percentage or a plain number in the page's language.
 * It has no look of its own; `static styles`, here, begins empty. What it does is @vera-components/format-number/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/format-number/behavior';

export class VeraFormatNumber extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
    }
  `;
}

if (!customElements.get('vera-format-number')) customElements.define('vera-format-number', VeraFormatNumber);

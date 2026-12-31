/**
 * @vera-components/local-time 0.1.2
 *
 * <vera-local-time>: The author's own <time>, written as a date and time in the reader's zone and the page's language.
 * It has no look of its own; `static styles`, here, begins empty. What it does is @vera-components/local-time/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/local-time/behavior';

export class VeraLocalTime extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
    }
  `;
}

if (!customElements.get('vera-local-time')) customElements.define('vera-local-time', VeraLocalTime);

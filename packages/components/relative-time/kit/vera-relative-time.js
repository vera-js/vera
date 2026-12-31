/**
 * @vera-components/relative-time 0.1.4
 *
 * <vera-relative-time>: The author's own <time>, kept as "3 hours ago" in the page's language by one timer for the page; past a threshold, the date.
 * It has no look of its own; `static styles`, here, begins empty. What it does is @vera-components/relative-time/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/relative-time/behavior';

export class VeraRelativeTime extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
    }
  `;
}

if (!customElements.get('vera-relative-time')) customElements.define('vera-relative-time', VeraRelativeTime);

/**
 * @vera-components/icon 0.1.4
 *
 * <vera-icon>: An icon from your own <svg> or a sprite reference.
 * It has no look of its own; `static styles`, here, begins empty. What it does is @vera-components/icon/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/icon/behavior';

export class VeraIcon extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = [];

  static styles = css`
    :host {
    }
  `;
}

if (!customElements.get('vera-icon')) customElements.define('vera-icon', VeraIcon);

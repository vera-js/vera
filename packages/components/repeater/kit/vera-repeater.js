/**
 * @vera-components/repeater 0.2.4
 *
 * <vera-repeater>: Rows of a form that the user adds, removes, undoes and reorders.
 * How it looks is `static styles`, here. What it does is @vera-components/repeater/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/repeater/behavior';

export class VeraRepeater extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      display: block;
    }
    :host [tabindex="-1"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-repeater')) customElements.define('vera-repeater', VeraRepeater);

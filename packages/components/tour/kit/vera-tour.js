/**
 * @vera-components/tour 0.2.3
 *
 * <vera-tour>: Step by step notes about the parts of a page.
 * How it looks is `static styles`, here. What it does is @vera-components/tour/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/tour/behavior';

export class VeraTour extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      display: block;
    }
    :host > [data-vera-part="panel"] {
      box-sizing: border-box;
      max-inline-size: min(22rem,calc(100vi - 16px));
      max-block-size: calc(100vb - 16px);
      overflow: auto;
      padding: 16px;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      background: var(--vera-surface,light-dark(#fff,#17171c));
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
    }
    :host > [data-vera-part="panel"] [data-vera-tour-focus]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host > [data-vera-part="panel"] [data-vera-part="target"] {
      display: none;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-tour')) customElements.define('vera-tour', VeraTour);

/**
 * @vera-components/transfer-list 0.2.3
 *
 * <vera-transfer-list>: An ordered choice, over your own list of checkboxes and your own second list.
 * How it looks is `static styles`, here. What it does is @vera-components/transfer-list/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/transfer-list/behavior';

export class VeraTransferList extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host) {
      display: grid;
      grid-template-columns: repeat(auto-fit,minmax(min(100%,14em),1fr));
      gap: 12px;
      align-items: start;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:host [data-vera-part="chosen"] button[data-vera-part="remove"]) {
      display: inline-grid;
      place-items: center;
      box-sizing: border-box;
      min-inline-size: max(24px,1.75em);
      min-block-size: max(24px,1.75em);
      margin-inline-start: 4px;
      padding: 0;
      border: 0;
      border-radius: var(--vera-radius,8px);
      background: none;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font: inherit;
      vertical-align: middle;
      cursor: pointer;
      touch-action: manipulation;
    }
    :host [data-vera-part="chosen"] button[data-vera-part="remove"]:hover {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host [data-vera-part="chosen"] button[data-vera-part="remove"]:disabled {
      opacity: .4;
      background: none;
      cursor: default;
    }
    :host [data-vera-part="chosen"] button[data-vera-part="remove"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host [data-vera-part="empty"] {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :host li input[type="checkbox" i][aria-disabled="true"] {
      opacity: .5;
      cursor: not-allowed;
    }
    @media (forced-colors: active) {
      :host [data-vera-part="chosen"] button[data-vera-part="remove"]:disabled {
        opacity: 1;
        color: GrayText;
      }
    }
    :where(:host, :host [data-vera-part="chosen"] button[data-vera-part="remove"]):where([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-transfer-list')) customElements.define('vera-transfer-list', VeraTransferList);

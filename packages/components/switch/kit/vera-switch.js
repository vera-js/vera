/**
 * @vera-components/switch 0.2.5
 *
 * <vera-switch>: A switch, also called a toggle, around the author's own <input type="checkbox">.
 * How it looks is `static styles`, here. What it does is @vera-components/switch/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { switchOptions, switchSetup } from '@vera-components/switch/behavior';

export class VeraSwitch extends define({ ...switchOptions, shadow: false, register: false }, switchSetup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host input[data-vera-switch]) {
      appearance: none;
      font-size: inherit;
      box-sizing: content-box;
      inline-size: 2.25em;
      block-size: 1.25em;
      margin: 0;
      vertical-align: middle;
      border: max(.1875em,calc(13px - 1.25em / 2)) solid transparent;
      border-radius: 999px;
      background: radial-gradient(circle closest-side,currentColor 92%,transparent) no-repeat .1875em center/.875em .875em, var(--vera-border-control,light-dark(#8a8a96,#686874)) padding-box;
      color: var(--vera-surface,light-dark(#fff,#17171c));
      transition: background-position .15s, background-color .15s;
      flex: none;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    :where(:host input[data-vera-switch]:dir(rtl)) {
      background-position: calc(100% - .1875em) center;
    }
    :where(:host input[data-vera-switch]:checked) {
      background: radial-gradient(circle closest-side,currentColor 92%,transparent) no-repeat calc(100% - .1875em) center/.875em .875em, var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) padding-box;
      color: var(--vera-accent-fg,light-dark(#fff,#0c0c10));
    }
    :host input[data-vera-switch]:checked:dir(rtl) {
      background-position: .1875em center;
    }
    :where(:host input[data-vera-switch]:is([aria-invalid="true"],:user-invalid)) {
      box-shadow: inset 0 0 0 2px var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host input[data-vera-switch]:disabled {
      opacity: .5;
    }
    :host input[data-vera-switch]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: calc(2px - max(.1875em,calc(13px - 1.25em / 2)));
    }
    @media (prefers-reduced-motion: reduce) {
      :host input[data-vera-switch] {
        transition: none;
      }
    }
    @media (forced-colors: active) {
      :where(:host input[data-vera-switch]) {
        forced-color-adjust: none;
        background-color: Canvas;
        box-shadow: inset 0 0 0 1px ButtonText;
        color: ButtonText;
      }
      :host input[data-vera-switch]:checked {
        background-color: Highlight;
        box-shadow: none;
        color: HighlightText;
      }
      :host input[data-vera-switch]:is([aria-invalid="true"],:user-invalid) {
        box-shadow: inset 0 0 0 2px CanvasText;
      }
      :host input[data-vera-switch]:disabled {
        opacity: 1;
        background-color: Canvas;
        box-shadow: inset 0 0 0 1px GrayText;
        color: GrayText;
      }
      :host input[data-vera-switch]:focus-visible {
        outline-color: Highlight;
      }
    }
  `;
}

if (!customElements.get('vera-switch')) customElements.define('vera-switch', VeraSwitch);

/**
 * @vera-components/checkbox 0.2.5
 *
 * <vera-checkbox>: A checkbox around the author's own <input type="checkbox">.
 * How it looks is `static styles`, here. What it does is @vera-components/checkbox/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { checkboxOptions, checkboxSetup } from '@vera-components/checkbox/behavior';

export class VeraCheckbox extends define({ ...checkboxOptions, shadow: false, register: false }, checkboxSetup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host input[data-vera-checkbox]) {
      appearance: none;
      font-size: inherit;
      box-sizing: content-box;
      inline-size: 1.125em;
      block-size: 1.125em;
      margin: 0;
      vertical-align: middle;
      border: max(.1875em,calc(13px - 1.125em / 2)) solid transparent;
      border-radius: calc(4px + max(.1875em,calc(13px - 1.125em / 2)));
      background: var(--vera-surface,light-dark(#fff,#17171c)) padding-box;
      background-image: linear-gradient(45deg,transparent 35%,currentColor 35% 65%,transparent 65%), linear-gradient(-45deg,transparent 41%,currentColor 41% 59%,transparent 59%);
      background-position: left .2em top .5em, left .44em bottom .325em;
      background-size: 0 0, 0 0;
      background-repeat: no-repeat;
      box-shadow: inset 0 0 0 1px var(--vera-border-control,light-dark(#8a8a96,#686874));
      color: var(--vera-accent-fg,light-dark(#fff,#0c0c10));
      flex: none;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    :where(:host) :where([shape="circle"] > input[data-vera-checkbox], [shape="circle"] > label > input[data-vera-checkbox], input[data-vera-checkbox]:is([data-vera-shape="circle"],[shape="circle"])) {
      border-radius: 50%;
    }
    :where(:host input[data-vera-checkbox]:hover:not(:disabled,:checked,:indeterminate)) {
      background-color: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host input[data-vera-checkbox]:checked) {
      background-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      background-size: .3em .3em, .5em .5em;
      box-shadow: none;
      transition: background-size .2s ease-out;
    }
    :where(:host input[data-vera-checkbox]:indeterminate) {
      background: linear-gradient(currentColor,currentColor) center/.625em .125em no-repeat, var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) padding-box;
      box-shadow: none;
    }
    :where(:host input[data-vera-checkbox]:is([aria-invalid="true"],:user-invalid)) {
      box-shadow: inset 0 0 0 2px var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host input[data-vera-checkbox]:disabled {
      opacity: .5;
    }
    :host input[data-vera-checkbox]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: calc(2px - max(.1875em,calc(13px - 1.125em / 2)));
    }
    @media (prefers-reduced-motion: reduce) {
      :host input[data-vera-checkbox]:checked {
        transition: none;
      }
    }
    @media (forced-colors: active) {
      :where(:host input[data-vera-checkbox]) {
        forced-color-adjust: none;
        background-color: Canvas;
        box-shadow: inset 0 0 0 1px ButtonText;
        color: CanvasText;
      }
      :host input[data-vera-checkbox]:checked,
      :host input[data-vera-checkbox]:indeterminate {
        background-color: Canvas;
        box-shadow: inset 0 0 0 1px ButtonText;
      }
      :host input[data-vera-checkbox]:is([aria-invalid="true"],:user-invalid) {
        box-shadow: inset 0 0 0 2px CanvasText;
      }
      :host input[data-vera-checkbox]:disabled {
        opacity: 1;
        box-shadow: inset 0 0 0 1px GrayText;
        color: GrayText;
      }
      :host input[data-vera-checkbox]:focus-visible {
        outline-color: Highlight;
      }
    }
  `;
}

if (!customElements.get('vera-checkbox')) customElements.define('vera-checkbox', VeraCheckbox);

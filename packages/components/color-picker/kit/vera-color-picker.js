/**
 * @vera-components/color-picker 0.2.3
 *
 * <vera-color-picker>: A color, typed or picked.
 * How it looks is `static styles`, here. What it does is @vera-components/color-picker/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/color-picker/behavior';

export class VeraColorPicker extends define({ ...options, shadow: false, register: false }, setup) {
  static styles = css`
    :where(:host > [data-vera-part="panel"]) {
      display: grid;
      gap: 8px;
      max-inline-size: 240px;
      margin-block-start: 8px;
    }
    :host > [data-vera-part="panel"] [data-vera-part="area"] {
      block-size: 160px;
      border-radius: var(--vera-radius,8px);
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
    }
    :host > [data-vera-part="panel"] [data-vera-part="thumb"] {
      border: 2px solid #fff;
      outline: 1px solid #000;
      border-radius: 50%;
    }
    :host > [data-vera-part="panel"] [data-vera-part="area"]:has(:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host > [data-vera-part="panel"] :is([data-vera-part="hue"],[data-vera-part="alpha"]) {
      appearance: none;
      inline-size: 100%;
      block-size: 24px;
      margin: 0;
      border-radius: var(--vera-radius,8px);
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
    }
    :host > [data-vera-part="panel"] [data-vera-part="swatch"] {
      block-size: 24px;
      border-radius: var(--vera-radius,8px);
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
    }
    :where(:host) {
      display: block;
    }
    :host > [data-vera-part="panel"] [data-vera-part="area"] {
      position: relative;
      touch-action: none;
      forced-color-adjust: none;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      background: linear-gradient(#0000,#000), linear-gradient(to right,#fff,hsl(var(--_vera-color-picker-hue) 100% 50%));
    }
    :host > [data-vera-part="panel"] [data-vera-part="area"] input {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      margin: 0;
      opacity: 0;
      pointer-events: none;
    }
    :host > [data-vera-part="panel"] [data-vera-part="thumb"] {
      position: absolute;
      box-sizing: border-box;
      inline-size: 20px;
      block-size: 20px;
      translate: -50% -50%;
      pointer-events: none;
      left: var(--_vera-color-picker-x);
      top: var(--_vera-color-picker-y);
    }
    :host > [data-vera-part="panel"] [data-vera-part="hue"],
    :host > [data-vera-part="panel"] [data-vera-part="alpha"] {
      forced-color-adjust: none;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    :host > [data-vera-part="panel"] [data-vera-part="hue"] {
      background: linear-gradient(to right,red,#ff0,lime,cyan,blue,#f0f,red);
    }
    :host > [data-vera-part="panel"] [data-vera-part="alpha"] {
      background: linear-gradient(to right,#0000,var(--_vera-color-picker-opaque)), repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/16px 16px;
    }
    :host > [data-vera-part="panel"] [data-vera-part="swatch"] {
      forced-color-adjust: none;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      background: linear-gradient(var(--vera-color-picker-color),var(--vera-color-picker-color)), repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/16px 16px;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
    :host > [data-vera-part="panel"][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-color-picker')) customElements.define('vera-color-picker', VeraColorPicker);

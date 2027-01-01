/**
 * @vera-components/signature-pad 0.2.6
 *
 * <vera-signature-pad>: Your own field for a typed name, with a pad to draw a signature beside it.
 * How it looks is `static styles`, here. What it does is @vera-components/signature-pad/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/signature-pad/behavior';

export class VeraSignaturePad extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host [data-vera-part="pad"] {
      margin-block: 8px;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      display: block;
      box-sizing: border-box;
      inline-size: 100%;
      max-inline-size: 500px;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      cursor: crosshair;
    }
    :host [data-vera-part="pad"] > svg {
      display: block;
      inline-size: 100%;
      aspect-ratio: 5/2;
      fill: currentColor;
      overflow: hidden;
    }
    :host(:disabled) [data-vera-part="pad"] {
      cursor: default;
      opacity: .5;
    }
    :host [data-vera-part="pad"][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-signature-pad')) customElements.define('vera-signature-pad', VeraSignaturePad);

/**
 * @vera-components/otp-input 0.2.3
 *
 * <vera-otp-input>: One native input of yours for a one-time code, wired in place.
 * How it looks is `static styles`, here. What it does is @vera-components/otp-input/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/otp-input/behavior';

export class VeraOtpInput extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      display: inline-block;
    }
    :where(:host input[data-vera-otp-input]) {
      --_vera-otp-step: calc(1ch + max(1.5em,24px));
      --_vera-otp-edge: 1px;
      --_vera-otp-line: var(--vera-border-control,light-dark(#8a8a96,#686874));
      --_vera-otp-fill: var(--vera-surface,light-dark(#fff,#17171c));
      --_vera-otp-ring: var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      appearance: none;
      box-sizing: content-box;
      inline-size: calc(calc(var(--_vera-otp-length) * var(--_vera-otp-step)) + 2px);
      block-size: max(2.5em,24px);
      margin: 0;
      border: 0;
      border-radius: 0;
      padding-block: 0;
      padding-inline: calc(max(1.5em,24px) / 2) calc(min(2.5em,8vi) - 2px);
      background: repeating-linear-gradient(90deg,transparent 0 calc(.1875em + var(--_vera-otp-edge)),var(--_vera-otp-fill) 0 calc(var(--_vera-otp-step) - .1875em - var(--_vera-otp-edge)),transparent 0 var(--_vera-otp-step)) 0 var(--_vera-otp-edge) / calc(var(--_vera-otp-length) * var(--_vera-otp-step)) calc(100% - 2 * var(--_vera-otp-edge)) no-repeat, repeating-linear-gradient(90deg,transparent 0 calc(.1875em + 0px),var(--_vera-otp-line) 0 calc(var(--_vera-otp-step) - .1875em - 0px),transparent 0 var(--_vera-otp-step)) 0 0 / calc(var(--_vera-otp-length) * var(--_vera-otp-step)) 100% no-repeat;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
      font-family: ui-monospace, Menlo, Consolas, "Courier New", monospace;
      font-variant-numeric: tabular-nums;
      letter-spacing: max(1.5em,24px);
      direction: ltr;
      text-align: left;
      text-indent: 0;
    }
    :host input[data-vera-otp-input]::placeholder {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      opacity: 1;
    }
    :where(:host input[data-vera-otp-input]:is([aria-invalid="true"],:user-invalid)) {
      --_vera-otp-line: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host input[data-vera-otp-input]:disabled {
      opacity: .5;
      cursor: not-allowed;
    }
    :where(:host input[data-vera-otp-input]:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :where(:host([data-vera-otp-input-host="lit"])) :where(input[data-vera-otp-input]),
    :where(:host input[data-vera-otp-input]:not([data-vera-otp-input-host] *):focus[style*="--_vera-otp-lit"]) {
      background: repeating-linear-gradient(90deg,transparent 0 calc(.1875em + 2px),var(--_vera-otp-fill) 0 calc(var(--_vera-otp-step) - .1875em - 2px),transparent 0 var(--_vera-otp-step)) calc(var(--_vera-otp-lit) * var(--_vera-otp-step)) 2px / var(--_vera-otp-step) calc(100% - 2 * 2px) no-repeat, repeating-linear-gradient(90deg,transparent 0 calc(.1875em + 0px),var(--_vera-otp-ring) 0 calc(var(--_vera-otp-step) - .1875em - 0px),transparent 0 var(--_vera-otp-step)) calc(var(--_vera-otp-lit) * var(--_vera-otp-step)) 0 / var(--_vera-otp-step) 100% no-repeat, repeating-linear-gradient(90deg,transparent 0 calc(.1875em + var(--_vera-otp-edge)),var(--_vera-otp-fill) 0 calc(var(--_vera-otp-step) - .1875em - var(--_vera-otp-edge)),transparent 0 var(--_vera-otp-step)) 0 var(--_vera-otp-edge) / calc(var(--_vera-otp-length) * var(--_vera-otp-step)) calc(100% - 2 * var(--_vera-otp-edge)) no-repeat, repeating-linear-gradient(90deg,transparent 0 calc(.1875em + 0px),var(--_vera-otp-line) 0 calc(var(--_vera-otp-step) - .1875em - 0px),transparent 0 var(--_vera-otp-step)) 0 0 / calc(var(--_vera-otp-length) * var(--_vera-otp-step)) 100% no-repeat;
      outline: 0;
    }
    :host input[data-vera-otp-input]:autofill {
      box-shadow: 0 0 0 1px var(--vera-border-control,light-dark(#8a8a96,#686874));
    }
    @media (forced-colors: active) {
      :where(:host input[data-vera-otp-input]) {
        forced-color-adjust: none;
        --_vera-otp-line: CanvasText;
        --_vera-otp-fill: Canvas;
        --_vera-otp-ring: Highlight;
        color: CanvasText;
      }
      :host input[data-vera-otp-input]::placeholder {
        color: GrayText;
      }
      :host input[data-vera-otp-input]:is([aria-invalid="true"],:user-invalid) {
        --_vera-otp-edge: 2px;
      }
      :where(:host input[data-vera-otp-input]:focus-visible) {
        outline-color: Highlight;
      }
      :host input[data-vera-otp-input]:disabled {
        --_vera-otp-line: GrayText;
        color: GrayText;
        opacity: 1;
      }
    }
    :host([masked]:not([data-vera-otp-shown])) input {
      -webkit-text-security: disc;
    }
    :host([masked]) input::placeholder {
      -webkit-text-security: none;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-otp-input')) customElements.define('vera-otp-input', VeraOtpInput);

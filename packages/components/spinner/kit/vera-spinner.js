/**
 * @vera-components/spinner 0.2.4
 *
 * <vera-spinner>: Shows that something is busy.
 * How it looks is `static styles`, here. What it does is @vera-components/spinner/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/spinner/behavior';

export class VeraSpinner extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/renderer', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host > [data-vera-part="arc"][data-vera-spinner] {
      display: inline-block;
      box-sizing: border-box;
      inline-size: var(--vera-spinner-size,1em);
      block-size: var(--vera-spinner-size,1em);
      border: var(--vera-spinner-width,.125em) solid var(--vera-spinner-track,color-mix(in srgb,currentColor 25%,transparent));
      border-block-start-color: var(--vera-spinner-color,currentColor);
      border-radius: 50%;
      vertical-align: -.125em;
      animation: vera-spinner-turn var(--vera-spinner-speed,.8s) linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      :host > [data-vera-part="arc"][data-vera-spinner] {
        animation: vera-spinner-pulse 2s ease-in-out infinite;
      }
    }
    @media (forced-colors: active) {
      :host > [data-vera-part="arc"][data-vera-spinner] {
        forced-color-adjust: none;
        border-color: Canvas;
        border-block-start-color: CanvasText;
      }
    }
    :host > [data-vera-part="label"][data-vera-spinner] {
      margin-inline-start: .5em;
    }
    @keyframes vera-spinner-turn {
      to {
        transform: rotate(1turn);
      }
    }
    @keyframes vera-spinner-pulse {
      50% {
        opacity: .35;
      }
    }
  `;
}

if (!customElements.get('vera-spinner')) customElements.define('vera-spinner', VeraSpinner);

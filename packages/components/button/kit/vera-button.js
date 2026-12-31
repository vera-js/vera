/**
 * @vera-components/button 0.2.5
 *
 * <vera-button>: Styles and enhances the author's own <button> or <a>.
 * How it looks is `static styles`, here. What it does is @vera-components/button/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/button/behavior';

export class VeraButton extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host [data-vera-button]) {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: .5em;
      box-sizing: border-box;
      min-block-size: max(24px,2.25em);
      margin: 0;
      margin-block-start: var(--_vera-group-above,0);
      margin-inline-start: var(--_vera-group-before,0);
      padding: 0 max(.875em,11px);
      position: relative;
      border: 1px solid transparent;
      border-start-start-radius: var(--_vera-group-start-start,var(--vera-radius,8px));
      border-start-end-radius: var(--_vera-group-start-end,var(--vera-radius,8px));
      border-end-start-radius: var(--_vera-group-end-start,var(--vera-radius,8px));
      border-end-end-radius: var(--_vera-group-end-end,var(--vera-radius,8px));
      font: inherit;
      font-weight: 500;
      line-height: 1.2;
      text-decoration: none;
      white-space: nowrap;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      --_vera-button-intent: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      --_vera-button-on: var(--vera-surface,light-dark(#fff,#17171c));
      background: transparent;
      color: var(--_vera-button-intent);
      border-color: color-mix(in srgb,var(--_vera-button-intent) 35%,transparent);
    }
    :host [data-vera-button][data-vera-variant="brand"] {
      --_vera-button-intent: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      --_vera-button-on: var(--vera-accent-fg,light-dark(#fff,#0c0c10));
    }
    :host [data-vera-button][data-vera-variant="danger"] {
      --_vera-button-intent: var(--vera-danger,light-dark(#c4321c,#ff7a66));
      --_vera-button-on: var(--vera-accent-fg,light-dark(#fff,#0c0c10));
    }
    :where(:host [data-vera-button][data-vera-appearance="filled"]) {
      background: var(--_vera-button-intent);
      color: var(--_vera-button-on);
      border-color: var(--_vera-button-intent);
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    :where(:host [data-vera-button][data-vera-appearance="plain"]) {
      border-color: transparent;
    }
    :where(:host [data-vera-button]:hover:not([aria-disabled="true"],:disabled)) {
      background: color-mix(in srgb,var(--_vera-button-intent) 8%,transparent);
    }
    :where(:host [data-vera-button][data-vera-appearance="filled"]:hover:not([aria-disabled="true"],:disabled)) {
      background: color-mix(in srgb,var(--_vera-button-intent) 94%,transparent);
    }
    :where(:host [data-vera-button][data-vera-appearance="filled"]:is([aria-pressed="false"],[aria-checked="false"])) {
      background: light-dark(color-mix(in srgb,var(--_vera-button-intent) 8%,transparent),color-mix(in srgb,var(--_vera-button-intent) 14%,transparent));
      color: var(--_vera-button-intent);
      border-color: transparent;
    }
    :where(:host [data-vera-button][data-vera-appearance="filled"]:is([aria-pressed="false"],[aria-checked="false"]):hover:not([aria-disabled="true"],:disabled)) {
      border-color: color-mix(in srgb,var(--_vera-button-intent) 35%,transparent);
    }
    :where(:host [data-vera-button]:is([aria-pressed="true"],[aria-checked="true"]):not([data-vera-appearance="filled"])) {
      background: color-mix(in srgb,var(--_vera-button-intent) 8%,transparent);
      border-color: var(--_vera-button-intent);
    }
    :where(:host [data-vera-button]:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :where(:host [data-vera-button]:disabled),
    :where(:host [data-vera-button][aria-disabled="true"]:not([data-vera-pending],[data-vera-button][data-vera-wait]:not([data-vera-wait="false"]))) {
      opacity: .55;
      cursor: not-allowed;
    }
    :where(:host [data-vera-button]:is([data-vera-pending],[data-vera-button][data-vera-wait]:not([data-vera-wait="false"]))) {
      cursor: progress;
    }
    :host [data-vera-button][data-vera-button="sm"] {
      font-size: .875em;
    }
    :host [data-vera-button][data-vera-button="md"] {
      font-size: 1em;
    }
    :host [data-vera-button][data-vera-button="lg"] {
      font-size: 1.125em;
    }
    :host [data-vera-button][data-vera-shape] {
      inline-size: max(24px,2.25em);
      min-inline-size: max(24px,2.25em);
      block-size: max(24px,2.25em);
      padding: 0;
    }
    :host [data-vera-button][data-vera-shape="circle"] {
      border-radius: 50%;
    }
    @media (forced-colors: active) {
      :where(:host [data-vera-button]) {
        border-color: ButtonText;
      }
      :where(:host [data-vera-button]:is([aria-pressed="true"],[aria-checked="true"])) {
        forced-color-adjust: none;
        background: Highlight;
        color: HighlightText;
        border-color: Highlight;
        outline-color: CanvasText;
      }
    }
    :host {
      display: contents;
    }
    :host [data-vera-button][data-vera-pending=""] {
      position: relative;
      -webkit-text-fill-color: transparent;
    }
    :host [data-vera-button][data-vera-pending=""] > :not([data-vera-part="pending"]) {
      opacity: 0;
    }
    :host [data-vera-part="pending"][data-vera-button-mark] {
      position: absolute;
      inset: 0;
      margin: auto;
      inline-size: 1em;
      block-size: 1em;
      box-sizing: border-box;
      border: .125em solid color-mix(in srgb,currentColor 25%,transparent);
      border-block-start-color: currentColor;
      border-radius: 50%;
      animation: vera-button-turn .8s linear infinite;
    }
    @keyframes vera-button-turn {
      to {
        transform: rotate(1turn);
      }
    }
    @keyframes vera-button-pulse {
      50% {
        opacity: .35;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host [data-vera-part="pending"][data-vera-button-mark] {
        animation: vera-button-pulse 2s ease-in-out infinite;
      }
    }
    @media (forced-colors: active) {
      :host [data-vera-part="pending"][data-vera-button-mark] {
        forced-color-adjust: none;
        border-color: Canvas;
        border-block-start-color: CanvasText;
      }
    }
    :host [data-vera-button][hidden]:not([hidden="until-found"]),
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-button')) customElements.define('vera-button', VeraButton);

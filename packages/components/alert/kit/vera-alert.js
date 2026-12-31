/**
 * @vera-components/alert 0.2.2
 *
 * <vera-alert>: A message that sits in the page.
 * How it looks is `static styles`, here. What it does is @vera-components/alert/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/alert/behavior';

export class VeraAlert extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      --_vera-alert-edge: var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      display: block;
      position: relative;
      box-sizing: border-box;
      padding: .75em 1em;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-inline-start: 4px solid var(--vera-alert-accent,var(--_vera-alert-edge));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      overflow-wrap: anywhere;
    }
    :host(:is([variant="info"],[data-vera-variant="info"])) {
      --_vera-alert-edge: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host(:is([variant="success"],[data-vera-variant="success"])) {
      --_vera-alert-edge: var(--vera-success,light-dark(#1a7f37,#4ac26b));
    }
    :host(:is([variant="warning"],[data-vera-variant="warning"])) {
      --_vera-alert-edge: var(--vera-warning,light-dark(#8a5a00,#e3b341));
    }
    :host(:is([variant="danger"],[data-vera-variant="danger"])) {
      --_vera-alert-edge: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host(:has(>[data-vera-part="close"])) {
      padding-inline-end: 3em;
    }
    :host > :where(h1, h2, h3, h4, h5, h6) {
      margin: 0;
      font-size: 1em;
      line-height: inherit;
    }
    :host > :where(p, ul, ol) {
      margin-block: .25em 0;
    }
    :host > p:first-child {
      margin-block-start: 0;
    }
    :host > [data-vera-part="close"] {
      position: absolute;
      inset-block-start: .5em;
      inset-inline-end: .5em;
      box-sizing: border-box;
      min-inline-size: 24px;
      min-block-size: 24px;
      padding: .25em .5em;
      border: 0;
      border-radius: var(--vera-radius,8px);
      background: none;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font: inherit;
      line-height: 1;
      cursor: pointer;
    }
    :host > [data-vera-part="close"]:hover {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host > [data-vera-part="close"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 1px;
    }
    @media (prefers-reduced-motion: no-preference) {
      :host(:not([data-vera-motion="none"],[data-vera-motion="none"] *)) {
        --_vera-alert-moves: 1;
        transition: opacity var(--vera-alert-duration,.2s) var(--vera-alert-easing,ease), translate var(--vera-alert-duration,.2s) var(--vera-alert-easing,ease);
      }
      @starting-style {
        :host(:not([data-vera-motion="none"],[data-vera-motion="none"] *)[data-vera-alert-entering]) {
          opacity: 0;
          translate: 0 .5rem;
        }
      }
      :host(:not([data-vera-motion="none"],[data-vera-motion="none"] *)[data-vera-alert-leaving]) {
        opacity: 0;
        translate: var(--vera-alert-distance,100%) 0;
        overflow: hidden;
        animation: vera-alert-collapse var(--vera-alert-duration,.2s) var(--vera-alert-easing,ease) var(--vera-alert-duration,.2s) both;
      }
      :host(:not([data-vera-motion="none"],[data-vera-motion="none"] *)[data-vera-alert-leaving]:dir(rtl)) {
        translate: calc(-1*var(--vera-alert-distance,100%)) 0;
      }
      @keyframes vera-alert-collapse {
        from {
          block-size: var(--_vera-alert-height);
        }
        to {
          block-size: 0;
          margin-block: 0 var(--_vera-alert-rest,0px);
          padding-block: 0;
          border-block-width: 0;
        }
      }
    }
    @media (forced-colors: active) {
      :host {
        border-color: CanvasText;
      }
    }
    :host([data-vera-alert-word])::before,
    :host [data-vera-alert-word]::before {
      content: "" / attr(data-vera-alert-word) " ";
    }
    :host([data-vera-alert-measure]) {
      overflow: hidden !important;
      block-size: 0 !important;
      margin-block: 0 !important;
      padding-block: 0 !important;
      border-block-width: 0 !important;
      transition: none !important;
      animation: none !important;
    }
    :host([data-vera-alert-measure="gone"]) {
      display: none !important;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-alert')) customElements.define('vera-alert', VeraAlert);

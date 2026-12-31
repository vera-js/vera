/**
 * @vera-components/toast 0.2.3
 *
 * <vera-toast>: The region for a page's short messages.
 * How it looks is `static styles`, here. What it does is @vera-components/toast/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/toast/behavior';

export class VeraToast extends define({ ...options, shadow: false, register: false }, setup) {
  static styles = css`
    :where(:host > [data-vera-toast-state]) {
      --_vera-toast-edge: var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      display: flex;
      align-items: center;
      gap: .75em;
      box-sizing: border-box;
      min-block-size: 3rem;
      margin-block: .25rem;
      padding: .625em .75em;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-inline-start: 4px solid var(--vera-toast-accent,var(--_vera-toast-edge));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
      overflow-wrap: anywhere;
    }
    :host > [data-vera-toast-state][data-variant="success"] {
      --_vera-toast-edge: var(--vera-success,light-dark(#1a7f37,#4ac26b));
    }
    :host > [data-vera-toast-state][data-variant="warning"] {
      --_vera-toast-edge: var(--vera-warning,light-dark(#8a5a00,#e3b341));
    }
    :host > [data-vera-toast-state][data-variant="danger"] {
      --_vera-toast-edge: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :where(:host > [data-vera-toast-state]) > :where([data-vera-part="message"]) {
      flex: 1;
      min-inline-size: 0;
    }
    :where(:host > [data-vera-toast-state]) :where([data-vera-part="action"], [data-vera-part="close"]) {
      flex: none;
      box-sizing: border-box;
      min-inline-size: 24px;
      min-block-size: 24px;
      padding: .25em .5em;
      border: 1px solid transparent;
      border-radius: var(--vera-radius,8px);
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    :where(:host > [data-vera-toast-state]) :where([data-vera-part="action"]) {
      border-color: var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      font-weight: 500;
    }
    :where(:host > [data-vera-toast-state]) :where([data-vera-part="close"]) {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :where(:host > [data-vera-toast-state]) :where([data-vera-part="action"], [data-vera-part="close"]):where(:hover) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host > [data-vera-toast-state]) :where([data-vera-part="action"], [data-vera-part="close"]):where(:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 1px;
    }
    @media (prefers-reduced-motion: no-preference) {
      :host(:not([data-vera-motion="none"],[data-vera-motion="none"] *)) > [data-vera-toast-state] {
        --_vera-toast-moves: 1;
        transition: opacity var(--vera-toast-duration,.2s) var(--vera-toast-easing,ease), translate var(--vera-toast-duration,.2s) var(--vera-toast-easing,ease);
      }
      :where(:host(:not([data-vera-motion="none"],[data-vera-motion="none"] *)) > [data-vera-toast-state][data-vera-toast-state="leaving"]) {
        opacity: 0;
        translate: var(--_vera-toast-out);
        overflow: hidden;
        animation: vera-toast-collapse var(--vera-toast-duration,.2s) var(--vera-toast-easing,ease) var(--vera-toast-duration,.2s) both;
      }
      @keyframes vera-toast-collapse {
        from {
          block-size: var(--_vera-toast-height);
        }
        to {
          block-size: 0;
          min-block-size: 0;
          margin-block: 0;
          padding-block: 0;
          border-block-width: 0;
        }
      }
      @starting-style {
        :host(:not([data-vera-motion="none"],[data-vera-motion="none"] *)) > [data-vera-toast-state][data-vera-entering] {
          opacity: 0;
          translate: 0 .5rem;
        }
        :host([placement^="top"]:not([data-vera-motion="none"],[data-vera-motion="none"] *)) > [data-vera-toast-state][data-vera-entering] {
          translate: 0 -.5rem;
        }
      }
    }
    @media (forced-colors: active) {
      :where(:host > [data-vera-toast-state]) {
        border-color: CanvasText;
      }
    }
    :where(:host(:popover-open)) {
      display: flex;
      flex-direction: column;
      position: fixed;
      inset: auto;
      margin: 0;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      overflow: visible;
      box-sizing: border-box;
      pointer-events: none;
      outline-offset: 4px;
      inline-size: min(24rem,calc(100vw - 2rem));
      inset-block-end: max(1rem,env(safe-area-inset-bottom,0px));
      inset-inline-end: max(1rem,env(safe-area-inset-right,0px));
    }
    :host(:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
    }
    :where(:host([placement^="top"]:popover-open)) {
      inset-block: max(1rem,env(safe-area-inset-top,0px)) auto;
      flex-direction: column-reverse;
    }
    :host([placement$="start"]:popover-open) {
      inset-inline: max(1rem,env(safe-area-inset-left,0px)) auto;
    }
    :host(:is([placement="top"],[placement="bottom"]):popover-open) {
      inset-inline: 0;
      margin-inline: auto;
    }
    :where(:host > [data-vera-toast-state]) {
      pointer-events: auto;
      flex: none;
      touch-action: pan-y;
    }
    :where(:host) {
      --_vera-toast-out: var(--vera-toast-distance,100%) 0;
    }
    :where(:host(:dir(rtl))),
    :where(:host([placement$="start"])) {
      --_vera-toast-out: calc(-1*var(--vera-toast-distance,100%)) 0;
    }
    :where(:host([placement$="start"]:dir(rtl))) {
      --_vera-toast-out: var(--vera-toast-distance,100%) 0;
    }
    :where(:host([placement="bottom"])) {
      --_vera-toast-out: 0 var(--vera-toast-distance,100%);
    }
    :host([placement="top"]) {
      --_vera-toast-out: 0 calc(-1*var(--vera-toast-distance,100%));
    }
    :host > [data-vera-toast-state]:is([data-vera-toast-state="waiting"],[data-vera-toast-state="closed"]) {
      display: none !important;
    }
    :host > [data-vera-toast-state][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-toast')) customElements.define('vera-toast', VeraToast);

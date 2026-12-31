/**
 * @vera-components/time-picker 0.2.4
 *
 * <vera-time-picker>: A list of times for your own <input type="time">.
 * How it looks is `static styles`, here. What it does is @vera-components/time-picker/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/time-picker/behavior';

export class VeraTimePicker extends define({ ...options, shadow: false, register: false }, setup) {
  static styles = css`
    :where(:host) {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    :where(:host [data-vera-time-picker-part="trigger"]) {
      display: inline-grid;
      place-items: center;
      flex: none;
      box-sizing: border-box;
      inline-size: max(24px,2em);
      block-size: max(24px,2em);
      margin: 0;
      padding: 0;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
      cursor: pointer;
    }
    :host [data-vera-time-picker-part="trigger"]:enabled:hover {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host [data-vera-time-picker-part="trigger"]:disabled {
      opacity: .5;
      cursor: default;
    }
    :host [data-vera-time-picker-part="trigger"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host [data-vera-time-picker-part="popup"] {
      min-inline-size: 8em;
      padding: 4px;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
      font: inherit;
      font-variant-numeric: tabular-nums;
    }
    :host [data-vera-time-picker-part="option"] {
      box-sizing: border-box;
      min-block-size: 24px;
      padding: 4px 8px;
      border-radius: calc(var(--vera-radius,8px) / 2);
      cursor: pointer;
      user-select: none;
    }
    :host [data-vera-time-picker-part="option"]:is(:hover,:focus) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host [data-vera-time-picker-part="option"][aria-disabled="true"] {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      text-decoration: line-through;
      cursor: default;
    }
    :host [data-vera-time-picker-part="option"][aria-selected="true"] {
      background: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      color: var(--vera-accent-fg,light-dark(#fff,#0c0c10));
      font-weight: 700;
    }
    :where(:host [data-vera-time-picker-part="option"]:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    :where(:host [data-vera-time-picker-part="option"][aria-selected="true"]:focus-visible) {
      outline-color: var(--vera-accent-fg,light-dark(#fff,#0c0c10));
      outline-offset: -4px;
    }
    @media (prefers-reduced-motion: no-preference) {
      :host [data-vera-time-picker-part="popup"] {
        transition: opacity 120ms ease;
      }
      @starting-style {
        :host [data-vera-time-picker-part="popup"]:popover-open {
          opacity: 0;
        }
      }
    }
    @media (forced-colors: active) {
      :host [data-vera-time-picker-part="trigger"]:disabled {
        opacity: 1;
        color: GrayText;
        border-color: GrayText;
      }
      :host [data-vera-time-picker-part="trigger"]:focus-visible,
      :where(:host [data-vera-time-picker-part="option"]:focus-visible) {
        outline-color: CanvasText;
      }
      :host [data-vera-time-picker-part="popup"] {
        border-color: CanvasText;
      }
      :host [data-vera-time-picker-part="option"][aria-disabled="true"] {
        color: GrayText;
      }
      :host [data-vera-time-picker-part="option"][aria-selected="true"] {
        forced-color-adjust: none;
        background: Highlight;
        color: HighlightText;
      }
      :host [data-vera-time-picker-part="option"][aria-selected="true"]:focus-visible {
        outline-color: HighlightText;
      }
    }
    @supports (position-anchor: --a) {
      :where(:host [data-vera-time-picker-part="popup"]) {
        position: fixed;
        inset: auto;
        margin: 4px 0;
        position-anchor: var(--_vera-time-picker-anchor);
      }
      :host [data-vera-time-picker-part="popup"]:is(:popover-open,[data-vera-placed]) {
        position-area: block-end span-inline-end;
        position-area: self-block-end span-self-inline-end;
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
      }
      :where(:host) @position-try --vera-slide {
        top: auto;
        bottom: 0;
      }
      :host [data-vera-time-picker-part="popup"][data-vera-crossed] {
        position-area: none;
      }
      :host [data-vera-time-picker-part="popup"][data-vera-crossed] {
        inset: auto;
        top: anchor(bottom);
        inset-inline-start: anchor(self-start);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host [data-vera-time-picker-part="popup"][data-vera-crossed][data-placement="block-start"] {
        inset: auto;
        bottom: anchor(top);
        inset-inline-start: anchor(self-start);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host [data-vera-time-picker-part="popup"][data-vera-crossed][data-placement="inline-end"] {
        inset: auto;
        top: anchor(top);
        inset-inline-start: anchor(self-end);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host [data-vera-time-picker-part="popup"][data-vera-crossed][data-placement="inline-start"] {
        inset: auto;
        top: anchor(top);
        inset-inline-end: anchor(self-start);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
    }
    :host [data-vera-time-picker-part="popup"] {
      box-sizing: border-box;
      max-inline-size: calc(100vi - 8px);
      max-block-size: min(20em,100dvb - 8px);
      overflow: auto;
      overscroll-behavior: contain;
    }
    :host [data-vera-time-picker-part="input"]::-webkit-calendar-picker-indicator {
      display: none;
    }
    :where(:host([hidden]:not([hidden="until-found"])), [data-vera-time-picker-part="trigger"][hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-time-picker')) customElements.define('vera-time-picker', VeraTimePicker);

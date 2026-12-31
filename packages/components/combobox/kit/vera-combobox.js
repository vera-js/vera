/**
 * @vera-components/combobox 0.2.6
 *
 * <vera-combobox>: A text field with suggestions over your own <input list> and <datalist>.
 * How it looks is `static styles`, here. What it does is @vera-components/combobox/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/combobox/behavior';

export class VeraCombobox extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host) {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    :where(:host [data-vera-combobox-part="trigger"]) {
      display: inline-grid;
      place-items: center;
      flex: none;
      box-sizing: border-box;
      min-inline-size: max(24px,2em);
      min-block-size: max(24px,2em);
      margin: 0;
      padding: 0;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
      cursor: pointer;
      touch-action: manipulation;
    }
    :host [data-vera-combobox-part="trigger"]:enabled:hover {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host [data-vera-combobox-part="trigger"]:disabled {
      opacity: .5;
      cursor: default;
    }
    :host [data-vera-combobox-part="trigger"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host [data-vera-combobox-part="list"] {
      padding: 4px;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
      font: inherit;
      text-align: start;
      list-style: none;
      box-sizing: border-box;
      max-block-size: 20em;
      max-inline-size: calc(100vi - 16px);
      overflow: auto;
      overscroll-behavior: contain;
    }
    :where(:host [data-vera-combobox-part="option"]) {
      box-sizing: border-box;
      min-block-size: 24px;
      padding: 6px 8px;
      border-inline-start: 3px solid transparent;
      border-radius: calc(var(--vera-radius,8px) - 4px);
      cursor: default;
      user-select: none;
      overflow-wrap: anywhere;
    }
    :where(:host [data-vera-combobox-part="option"]:hover) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host [data-vera-combobox-part="option"][aria-selected="true"]) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      border-inline-start-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host [data-vera-combobox-part="option"][aria-disabled="true"] {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      text-decoration: line-through;
    }
    :where(:host [data-vera-combobox-part="option-label"]) {
      display: block;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .85em;
    }
    :where(:host [data-vera-combobox-part="more"]) {
      display: block;
      padding: 6px 8px;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .85em;
    }
    :where(:host [data-vera-combobox-part="group-label"]) {
      display: block;
      padding: 8px 8px 4px;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .85em;
      font-weight: 600;
    }
    @media (prefers-reduced-motion: no-preference) {
      :host [data-vera-combobox-part="list"] {
        transition: opacity 120ms ease;
      }
      @starting-style {
        :host [data-vera-combobox-part="list"]:popover-open {
          opacity: 0;
        }
      }
    }
    @media (forced-colors: active) {
      :host [data-vera-combobox-part="trigger"]:disabled {
        opacity: 1;
        color: GrayText;
        border-color: GrayText;
      }
      :host [data-vera-combobox-part="trigger"]:focus-visible {
        outline-color: CanvasText;
      }
      :host [data-vera-combobox-part="list"] {
        border-color: CanvasText;
      }
      :where(:host [data-vera-combobox-part="option"]) {
        border-inline-start-color: Canvas;
      }
      :host [data-vera-combobox-part="option"][aria-disabled="true"] {
        color: GrayText;
      }
      :host [data-vera-combobox-part="option"][aria-selected="true"] {
        forced-color-adjust: none;
        background: Highlight;
        color: HighlightText;
        border-inline-start-color: Highlight;
      }
      :host [data-vera-combobox-part="option"][aria-selected="true"] [data-vera-combobox-part="option-label"] {
        color: HighlightText;
      }
    }
    :where(:host([hidden]:not([hidden="until-found"])), [data-vera-combobox-part][hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-combobox')) customElements.define('vera-combobox', VeraCombobox);

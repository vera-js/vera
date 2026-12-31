/**
 * @vera-components/mention-input 0.2.6
 *
 * <vera-mention-input>: Names and tags while typing.
 * How it looks is `static styles`, here. What it does is @vera-components/mention-input/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/mention-input/behavior';

export class VeraMentionInput extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host [data-vera-mention-input-part="list"]) {
      padding: 4px;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
      font: inherit;
      text-align: start;
      list-style: none;
    }
    :where(:host [data-vera-mention-input-part="option"]) {
      box-sizing: border-box;
      min-block-size: 24px;
      padding: 6px 8px;
      border-inline-start: 3px solid transparent;
      border-radius: calc(var(--vera-radius,8px) - 4px);
      cursor: default;
      user-select: none;
      overflow-wrap: anywhere;
    }
    :where(:host [data-vera-mention-input-part="option"]:hover) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host [data-vera-mention-input-part="option"][aria-selected="true"]) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      border-inline-start-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :where(:host [data-vera-mention-input-part="option"][aria-disabled="true"]) {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      text-decoration: line-through;
    }
    :where(:host [data-vera-mention-input-part="option-label"]) {
      display: block;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .85em;
    }
    :where(:host [data-vera-mention-input-part="more"]) {
      display: block;
      padding: 6px 8px;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .85em;
    }
    @media (prefers-reduced-motion: no-preference) {
      :host [data-vera-mention-input-part="list"] {
        transition: opacity 120ms ease;
      }
      @starting-style {
        :host [data-vera-mention-input-part="list"]:popover-open {
          opacity: 0;
        }
      }
    }
    @media (forced-colors: active) {
      :host [data-vera-mention-input-part="list"] {
        border-color: CanvasText;
      }
      :where(:host [data-vera-mention-input-part="option"]) {
        border-inline-start-color: Canvas;
      }
      :where(:host [data-vera-mention-input-part="option"][aria-disabled="true"]) {
        color: GrayText;
      }
      :where(:host [data-vera-mention-input-part="option"][aria-selected="true"]) {
        forced-color-adjust: none;
        background: Highlight;
        color: HighlightText;
        border-inline-start-color: Highlight;
      }
      :where(:host [data-vera-mention-input-part="option"][aria-selected="true"]) :where([data-vera-mention-input-part="option-label"]) {
        color: HighlightText;
      }
    }
    :where(:host) {
      display: block;
      position: relative;
    }
    :host [data-vera-mention-input-part="list"] {
      box-sizing: border-box;
      max-block-size: 20em;
      max-inline-size: calc(100vi - 16px);
      overflow: auto;
      overscroll-behavior: contain;
    }
    :where(:host [data-vera-mention-input-part="marks"]) {
      position: absolute;
      box-sizing: border-box;
      margin: 0;
      border-style: solid;
      border-color: transparent;
      overflow: hidden;
      pointer-events: none;
      color: transparent;
    }
    :where(:host [data-vera-mention-input-part="marks"] mark) {
      color: transparent;
      background: color-mix(in srgb,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) 22%,transparent);
      border-radius: 3px;
      -webkit-box-decoration-break: clone;
      box-decoration-break: clone;
    }
    :where(:host [data-vera-mention-input-part="marks"][data-vera-mention-input-part-line]) {
      display: flex;
      align-items: center;
    }
    :where(:host([data-vera-look="none"]) [data-vera-mention-input-part="marks"], :host [data-vera-look="none"] [data-vera-mention-input-part="marks"]) {
      display: none;
    }
    @media (forced-colors: active) {
      :host [data-vera-mention-input-part="marks"] mark {
        background: none;
        border-block-end: 2px solid Highlight;
      }
    }
    :where(:host([hidden]:not([hidden="until-found"])), [data-vera-mention-input-part][hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-mention-input')) customElements.define('vera-mention-input', VeraMentionInput);

/**
 * @vera-components/sortable-list 0.2.4
 *
 * <vera-sortable-list>: A list the user puts in order, over your own <ul> or <ol>, wired in place.
 * How it looks is `static styles`, here. What it does is @vera-components/sortable-list/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/sortable-list/behavior';

export class VeraSortableList extends define({ ...options, shadow: false, register: false }, setup) {
  static styles = css`
    :where(:host) {
      display: block;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:host > :is(ul,ol)) {
      margin: 0;
      padding: 0;
    }
    :host > ul {
      list-style: none;
    }
    :host > ol {
      list-style-position: inside;
    }
    :where(:host > :is(ul,ol) > li) {
      margin-block-end: 4px;
      padding: 6px 8px;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
    }
    :where(:host([data-vera-sorting="keyboard"]) > :is(ul,ol) > li) {
      cursor: pointer;
    }
    :where(:host > :is(ul,ol) > li[data-vera-lifted]) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -1px;
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
    }
    @media (prefers-reduced-motion: no-preference) {
      :host([data-vera-sorting]) > :is(ul,ol) > li:not([data-vera-lifted]) {
        transition: translate 160ms ease;
      }
    }
    @media (forced-colors: active) {
      :where(:host > :is(ul,ol) > li[data-vera-lifted]) {
        outline-color: Highlight;
      }
    }
    :where(:host button[data-vera-part="handle"], :host button:is([data-vera-part="earlier"],[data-vera-part="later"])) {
      display: inline-grid;
      place-items: center;
      box-sizing: border-box;
      min-inline-size: max(24px,1.75em);
      min-block-size: max(24px,1.75em);
      margin-inline-end: 4px;
      padding: 0;
      border: 0;
      border-radius: var(--vera-radius,8px);
      background: none;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font: inherit;
      vertical-align: middle;
    }
    :where(:host button[data-vera-part="handle"]) {
      cursor: grab;
    }
    :where(:host button:is([data-vera-part="earlier"],[data-vera-part="later"])) {
      cursor: pointer;
      touch-action: manipulation;
    }
    :where(:host button[data-vera-part="handle"]:hover, :host button:is([data-vera-part="earlier"],[data-vera-part="later"]):hover) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:host button[data-vera-part="handle"]:disabled, :host button:is([data-vera-part="earlier"],[data-vera-part="later"]):disabled) {
      opacity: .4;
      background: none;
      cursor: default;
    }
    :host button[data-vera-part="handle"]:empty::before {
      content: "";
      inline-size: 1em;
      block-size: .375em;
      border-block: 2px solid currentColor;
    }
    :where(:host button[data-vera-part="handle"]:focus-visible, :host button:is([data-vera-part="earlier"],[data-vera-part="later"]):focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host([data-vera-sorting="pointer"]),
    :host([data-vera-sorting="pointer"]) button[data-vera-part="handle"] {
      cursor: grabbing;
    }
    @media (forced-colors: active) {
      :where(:host button[data-vera-part="handle"]:focus-visible, :host button:is([data-vera-part="earlier"],[data-vera-part="later"]):focus-visible) {
        outline-color: CanvasText;
      }
      :where(:host button[data-vera-part="handle"]:disabled, :host button:is([data-vera-part="earlier"],[data-vera-part="later"]):disabled) {
        opacity: 1;
        color: GrayText;
      }
    }
    :where(:host button[data-vera-part="handle"]) {
      -webkit-user-select: none;
      user-select: none;
      -webkit-touch-callout: none;
    }
    :where(:host([data-vera-sorting])) {
      -webkit-user-select: none;
      user-select: none;
    }
    :host [data-vera-lifted] {
      position: relative;
      z-index: 1;
    }
    :where(:host([data-vera-sorting]), :host([data-vera-sorting]) *) {
      overflow-anchor: none;
    }
    :where(:host, :host button[data-vera-part="handle"], :host button:is([data-vera-part="earlier"],[data-vera-part="later"]))[hidden]:not([hidden="until-found"]) {
      display: none;
    }
    :host button[data-vera-part="handle"] {
      touch-action: none !important;
    }
  `;
}

if (!customElements.get('vera-sortable-list')) customElements.define('vera-sortable-list', VeraSortableList);

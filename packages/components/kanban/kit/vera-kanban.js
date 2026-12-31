/**
 * @vera-components/kanban 0.2.2
 *
 * <vera-kanban>: Columns of cards, put in order and moved from one column to another by their user, over the author's own headings and lists.
 * How it looks is `static styles`, here. What it does is @vera-components/kanban/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/kanban/behavior';

export class VeraKanban extends define({ ...options, shadow: false, register: false }, setup) {
  static styles = css`
    :where(:host) {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 4px 4px 3em;
      overflow: auto hidden;
      scroll-snap-type: x proximity;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:host > *) {
      flex: 1 0 min(17em,85%);
      box-sizing: border-box;
      min-inline-size: 0;
      scroll-snap-align: start;
    }
    :where(:host :is(ul,ol)[data-column]) {
      box-sizing: border-box;
      margin: 0;
      padding: 6px;
      list-style: none;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
    }
    :where(:host :is(ul,ol)[data-column][data-vera-over]) {
      border: 2px dashed var(--vera-danger,light-dark(#c4321c,#ff7a66));
      padding: 5px;
    }
    :where(:host :is(ul,ol)[data-column] > li:not([data-vera-part="empty"])) {
      margin-block-end: 6px;
      padding: 6px 8px;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
    }
    :where(:host :is(ul,ol)[data-column] > [data-vera-part="empty"]) {
      padding: 6px 8px;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :where(:host button[data-vera-part="handle"]) {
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
      cursor: grab;
    }
    :where(:host button[data-vera-part="handle"]:hover) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:host button[data-vera-part="handle"]:disabled) {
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
    :host button[data-vera-part="handle"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :where(:host([data-vera-sorting="pointer"])),
    :where(:host([data-vera-sorting="pointer"]) button[data-vera-part="handle"]) {
      cursor: grabbing;
    }
    :where(:host([data-vera-sorting="keyboard"]) :is(ul,ol)[data-column]) {
      cursor: pointer;
    }
    :where(:host([data-vera-sorting]) :is(ul,ol)[data-column][data-closed]:not(:has([data-vera-lifted]))) {
      opacity: .6;
      cursor: not-allowed;
    }
    :host :is(ul,ol)[data-column] > li:not([data-vera-part="empty"])[data-vera-lifted] {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -1px;
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
    }
    @media (prefers-reduced-motion: no-preference) {
      :host([data-vera-sorting]) :is(ul,ol)[data-column] > li:not([data-vera-part="empty"]):not([data-vera-lifted]) {
        transition: translate 160ms ease;
      }
    }
    @media (forced-colors: active) {
      :host :is(ul,ol)[data-column] > li:not([data-vera-part="empty"])[data-vera-lifted] {
        outline-color: Highlight;
      }
      :host button[data-vera-part="handle"]:focus-visible {
        outline-color: CanvasText;
      }
      :where(:host button[data-vera-part="handle"]:disabled) {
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
    :host :is(ul,ol)[data-column] {
      min-block-size: 3em;
    }
    :where(:host :is(ul,ol)[data-column]:has(>li:not([data-vera-part="empty"])) > [data-vera-part="empty"]) {
      display: none;
    }
    :where(:host, :host button[data-vera-part="handle"]):where([hidden]:not([hidden="until-found"])) {
      display: none;
    }
    :host button[data-vera-part="handle"] {
      touch-action: none !important;
    }
    :host([data-vera-sorting]) {
      scroll-snap-type: none !important;
    }
  `;
}

if (!customElements.get('vera-kanban')) customElements.define('vera-kanban', VeraKanban);

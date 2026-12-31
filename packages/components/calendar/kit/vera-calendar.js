/**
 * @vera-components/calendar 0.2.7
 *
 * <vera-calendar>: A month grid for picking a date.
 * How it looks is `static styles`, here. What it does is @vera-components/calendar/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/calendar/behavior';

export class VeraCalendar extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/renderer', '@verajs/styles'];

  static styles = css`
    :host {
      display: block;
      inline-size: fit-content;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:host) :where([data-vera-part="header"]) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-block-end: 4px;
    }
    :where(:host) :where([data-vera-part="heading"]) {
      font-weight: 600;
      text-align: center;
    }
    :where(:host) :where(:is([data-vera-part="previous"],[data-vera-part="next"])) {
      inline-size: max(24px,2.25em);
      block-size: max(24px,2.25em);
      padding: 0;
      display: grid;
      place-items: center;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      border-radius: var(--vera-radius,8px);
      cursor: pointer;
      touch-action: manipulation;
    }
    :where(:host) :where(:is([data-vera-part="previous"],[data-vera-part="next"]):hover) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host) :where(:is([data-vera-part="previous"],[data-vera-part="next"]):is([aria-disabled="true"],:disabled)) {
      opacity: .4;
      background: none;
      cursor: default;
    }
    :where(:host) :where([data-vera-part="header"][data-several]) {
      block-size: max(24px,2.25em);
      margin-block-end: calc(-1 * max(24px,2.25em));
    }
    :where(:host) :where([data-vera-part="header"]:is([data-several],[data-menus])) :where([data-vera-part="heading"]) {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    :where(:host) :where([data-vera-part="header"][data-several]) :where(button) {
      position: relative;
    }
    :host [data-vera-part="menus"] {
      display: flex;
      gap: 4px;
    }
    :where(:host) :where([data-vera-part="menus"]) :where(select) {
      block-size: max(24px,2.25em);
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-weight: 600;
      border-radius: var(--vera-radius,8px);
      cursor: pointer;
    }
    :where(:host) :where([data-vera-part="menus"]) :where(select:hover) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host) :where([data-vera-part="menus"]) :where(select:disabled) {
      opacity: .4;
      background: none;
      cursor: default;
    }
    :where(:host) :where([data-vera-part="menus"]) :where(option) {
      color: CanvasText;
      background: Canvas;
    }
    :where(:host) :where([data-vera-part="menus"]) :where(select:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host [data-vera-part="months"] {
      display: flex;
      flex-wrap: wrap;
      align-items: start;
      gap: 8px 24px;
    }
    :host [data-vera-part="caption"] {
      font-weight: 600;
      line-height: max(24px,2.25em);
    }
    :host [data-vera-part="grid"] {
      border-collapse: separate;
      border-spacing: 2px;
      font-variant-numeric: tabular-nums;
    }
    :where(:host) :where([data-vera-part="weekday"]) {
      font-size: .8em;
      font-weight: 400;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      padding: 4px 0;
    }
    :where(:host) :where([data-vera-part="week"]) {
      inline-size: max(24px,2.25em);
      block-size: max(24px,2.25em);
      padding: 0;
      font-size: .8em;
      font-weight: 400;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      text-align: center;
      border-inline-end: 1px solid;
    }
    :where(:host) :where(td) {
      box-sizing: border-box;
      inline-size: max(24px,2.25em);
      block-size: max(24px,2.25em);
      padding: 0;
      text-align: center;
    }
    :where(:host) :where([data-vera-part="day"]) {
      border-radius: var(--vera-radius,8px);
      cursor: pointer;
      user-select: none;
    }
    :host [data-vera-part="day"][data-weekend] {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :where(:host) :where([data-vera-part="day"]:hover) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host [data-vera-part="day"][aria-current="date"] {
      font-weight: 600;
      text-decoration: underline 2px;
      text-underline-offset: .25em;
    }
    :host [data-vera-part="day"][aria-disabled="true"] {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      text-decoration: line-through;
      background: none;
      cursor: default;
    }
    :host [data-vera-part="day"][aria-current="date"][aria-disabled="true"] {
      text-decoration: underline line-through;
    }
    :host [data-vera-part="day"][aria-selected="true"] {
      background: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      color: var(--vera-accent-fg,light-dark(#fff,#0c0c10));
      font-weight: 700;
    }
    :host [data-vera-part="day"][data-note] {
      position: relative;
      padding-block-end: .6em;
      line-height: 1.2;
    }
    :host [data-vera-part="day"][data-note]::after {
      position: absolute;
      inset-inline: 0;
      inset-block-end: 2px;
      font-size: .6em;
      font-weight: 400;
      line-height: 1;
      white-space: nowrap;
      overflow: hidden;
    }
    :host [data-vera-part="day"][data-note=""]::after {
      content: "•";
    }
    :host [data-vera-part="day"][data-range~="middle"] {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      color: inherit;
      font-weight: 400;
      border-radius: 0;
      border-block: 2px solid var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host [data-vera-part="day"][data-range~="preview"] {
      border-block: 2px dashed var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :where(:host) :where([data-vera-part="day"]:focus-visible),
    :host :is([data-vera-part="previous"],[data-vera-part="next"]):focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    @media (forced-colors: active) {
      :host [data-vera-part="day"][aria-disabled="true"] {
        color: GrayText;
      }
      :host [data-vera-part="day"][aria-selected="true"] {
        forced-color-adjust: none;
        background: Highlight;
        color: HighlightText;
      }
      :host [data-vera-part="day"][data-range~="middle"] {
        background: Canvas;
        color: CanvasText;
        border-block-color: Highlight;
      }
      :host [data-vera-part="day"]:focus-visible,
      :host :is([data-vera-part="previous"],[data-vera-part="next"]):focus-visible {
        outline-color: CanvasText;
      }
    }
    :host td[data-note]:not([data-note=""])::after {
      content: attr(data-note);
      display: block;
    }
    :host [data-vera-part="icon"] {
      display: inline-flex;
      align-items: baseline;
    }
    :host [data-vera-part="icon"]:dir(rtl) {
      scale: -1 1;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-calendar')) customElements.define('vera-calendar', VeraCalendar);

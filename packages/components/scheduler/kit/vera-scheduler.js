/**
 * @vera-components/scheduler 0.2.4
 *
 * <vera-scheduler>: A calendar of events over days the page writes, each with its list.
 * How it looks is `static styles`, here. What it does is @vera-components/scheduler/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/scheduler/behavior';

export class VeraScheduler extends define({ ...options, shadow: false, register: false }, setup) {
  static styles = css`
    :where(:host > [data-vera-part="place"]) {
      border: 2px dashed var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      border-radius: var(--vera-radius,8px);
    }
    :where(:host > [data-vera-part="box"]) {
      border: 1px solid var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      opacity: .6;
    }
    :where(:host) {
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:host > :is(ol,ul)[data-vera-days]),
    :where(:host > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul)) {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days]) {
      flex: 1 0 auto;
      grid-auto-rows: minmax(7em,1fr);
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
      overflow: hidden;
    }
    :where(:host([data-vera-view="month"]) > [data-vera-part="weekdays"]) {
      padding: 0 1px 4px;
      font-size: .8em;
      text-align: center;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :where(:host([data-vera-view="month"]) > [data-vera-part="weekdays"] > span) {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    :host([data-vera-view="month"]) > :is(button,[data-vera-part="previous"],[data-vera-part="next"],[data-vera-part="today"]) {
      align-self: flex-start;
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day]) {
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      min-inline-size: 0;
      padding: 4px;
      border: 0 solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-block-start-width: 1px;
      border-inline-start-width: 1px;
      border-inline-end-width: var(--_vera-scheduler-end,0);
      margin: -1px 0 0 -1px;
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day]:dir(rtl)) {
      margin: -1px -1px 0 0;
    }
    :host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day]::before {
      content: attr(data-vera-date);
      content: attr(data-vera-date)/"";
      flex: none;
      box-sizing: border-box;
      block-size: calc(var(--_vera-scheduler-date) - 4px);
      font-size: .85em;
      line-height: 1.6;
      font-variant-numeric: tabular-nums;
    }
    :where(:host > :is(ol,ul)[data-vera-days] > li[data-day] > [data-vera-part="add"]) {
      box-sizing: border-box;
      min-inline-size: 24px;
      min-block-size: 24px;
      padding: 0;
      border: 0;
      border-radius: var(--vera-radius,8px);
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
      line-height: 1;
      cursor: pointer;
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day] > [data-vera-part="add"]) {
      position: absolute;
      inset-block-start: 2px;
      inset-inline-end: 2px;
    }
    @media (hover: hover) {
      :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day]:not(:hover,:focus-within) > [data-vera-part="add"]) {
        opacity: 0;
      }
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul)) {
      flex: 1 0 0;
      block-size: 0;
      min-block-size: 0;
      margin-block-start: calc(var(--_vera-scheduler-bars,0)*var(--_vera-scheduler-row));
      overflow: hidden auto;
      scrollbar-width: thin;
    }
    :host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul):has(>li:not([data-vera-bar],[hidden])) {
      min-block-size: max(24px,var(--_vera-scheduler-row));
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul) > li) {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day][data-vera-beside]) {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :host > :is(ol,ul)[data-vera-days] > li[data-day][aria-current="date"]::before,
    :where(:host([data-vera-view="agenda"]) > :is(ol,ul)[data-vera-days] > li[data-day][aria-current="date"] > :is(h2,h3,h4,h5,h6)) {
      font-weight: 700;
      text-decoration: underline 2px;
      text-underline-offset: .2em;
      color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :where(:host > :is(ol,ul)[data-vera-days] > li[data-day][data-vera-unavailable]) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day][data-vera-unavailable]::before {
      text-decoration: line-through;
    }
    :where(:host([data-vera-view="agenda"]) > :is(ol,ul)[data-vera-days] > li[data-day]) {
      margin-block-end: 1em;
    }
    :where(:host([data-vera-view="agenda"]) > :is(ol,ul)[data-vera-days] > li[data-day] > :is(h2,h3,h4,h5,h6)) {
      margin: 0 0 .25em;
      font-size: 1em;
    }
    :where(:host > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul) > li[data-vera-cut]) {
      opacity: .6;
      outline: 1px dashed currentColor;
      outline-offset: -1px;
    }
    :where(:host > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul) > li[data-vera-lifted]) {
      opacity: .6;
      outline: 2px solid var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      outline-offset: -2px;
    }
    :host > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul) > li[data-vera-picked] {
      box-shadow: inset 0 0 0 2px var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :where(:host > :is(ol,ul)[data-vera-days] > li[data-day][data-vera-drop]) {
      outline: 2px dashed var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    :where(:host > :is(ol,ul)[data-vera-days] > li[data-day]:focus-visible),
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day] :focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul) > li[data-vera-bar]) {
      padding-inline: 4px;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-inline-start: 3px solid var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    @media (forced-colors: active) {
      :where(:host > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul) > li[data-vera-picked]) {
        outline: 2px solid Highlight;
        outline-offset: -2px;
      }
      :host > :is(ol,ul)[data-vera-days] > li[data-day][data-vera-drop] {
        outline-color: Highlight;
      }
      :host > :is(ol,ul)[data-vera-days] > li[data-day]:focus-visible,
      :host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day] :focus-visible {
        outline-color: CanvasText;
      }
      :where(:host > :is(ol,ul)[data-vera-days] > li[data-day][data-vera-unavailable]) {
        color: GrayText;
      }
    }
    :where(:host) {
      display: block;
      position: relative;
    }
    :where(:host > :is([data-vera-part="place"],[data-vera-part="box"])) {
      position: absolute;
      box-sizing: border-box;
      pointer-events: none;
      z-index: 3;
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days]) {
      display: grid;
      grid-template-columns: repeat(7,minmax(0,1fr));
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day]) {
      --_vera-scheduler-date: 1.75rem;
      --_vera-scheduler-row: var(--vera-scheduler-row,1.6rem);
      position: relative;
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul) > li) {
      position: relative;
    }
    :where(:host([data-vera-view="month"]) > [data-vera-part="weekdays"]) {
      display: grid;
      grid-template-columns: repeat(7,minmax(0,1fr));
    }
    :where(:host([data-vera-view="month"])) {
      display: flex;
      flex-direction: column;
    }
    :where(:host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day] > :is(h2,h3,h4,h5,h6)),
    :where(:host :is([data-vera-part="cut"],[data-vera-part="picked"])) {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      margin: 0;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    :host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul) > li[data-vera-bar] {
      position: absolute;
      z-index: 1;
      box-sizing: border-box;
      inset-block-start: calc(var(--_vera-scheduler-date) + var(--_vera-scheduler-line)*var(--_vera-scheduler-row));
      inset-inline-start: 0;
      inline-size: calc(var(--_vera-scheduler-span)*100%);
      block-size: var(--_vera-scheduler-row);
    }
    @media (any-pointer: coarse) {
      :host([movable]) > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul) > li {
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
      }
      :host([movable]) > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul) > li :is(input,textarea,select,[contenteditable]) {
        -webkit-user-select: auto;
        user-select: auto;
      }
    }
    :host [data-vera-own="later"] {
      cursor: pointer;
    }
    :host([resizable][data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day] > :is(ol,ul) > li:is([data-vera-ends],:not([data-vera-bar]))::after {
      content: "";
      position: absolute;
      inset-block: 0;
      inset-inline-end: 0;
      inline-size: 8px;
      cursor: ew-resize;
    }
    :host > :is(ol,ul)[data-vera-days] > [data-vera-out],
    :host([data-vera-view="agenda"]) > :is(ol,ul)[data-vera-days] > [data-vera-own] {
      display: none !important;
    }
    :host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days] > li[data-day][hidden]:not([hidden="until-found"]),
    :host([hidden]:not([hidden="until-found"])),
    :host([data-vera-view="month"]) > :is(ol,ul)[data-vera-days][hidden]:not([hidden="until-found"]),
    :host([data-vera-view="month"][hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-scheduler')) customElements.define('vera-scheduler', VeraScheduler);

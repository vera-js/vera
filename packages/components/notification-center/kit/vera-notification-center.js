/**
 * @vera-components/notification-center 0.2.4
 *
 * <vera-notification-center>: The parts of a notification inbox that HTML leaves out, over your own button, popover and list.
 * How it looks is `static styles`, here. What it does is @vera-components/notification-center/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/notification-center/behavior';

export class VeraNotificationCenter extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host [data-vera-notification-center="popup"][popover]) {
      inline-size: 24em;
      padding: 8px;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
      font: inherit;
    }
    :host [data-vera-notification-center="popup"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    :where(:host [data-vera-notification-center="list"]) {
      margin: 0;
      padding: 0;
    }
    :where(:host [data-vera-notification-center="popup"] > :is(ul,ol):not(:has(>*))) {
      margin: 0;
      padding: 0;
    }
    :where(:host [data-vera-notification-center="row"]) {
      list-style-type: "";
      padding: 8px 12px;
      border-inline-start: 3px solid transparent;
      overflow-wrap: anywhere;
    }
    :where(:host [data-vera-notification-center="row"]:nth-last-child(n+2 of :not([hidden]))) {
      border-block-end: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
    }
    :where(:host [data-vera-notification-center="row"][data-unread]:not([data-unread="false"])) {
      border-inline-start-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :where(:host [data-vera-notification-center="row"][data-unread]:not([data-unread="false"]) a[href]) {
      font-weight: 700;
    }
    :where(:host [data-vera-notification-center="row"] time) {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :where(:host [data-vera-notification-center="empty"]) {
      padding: 24px 12px;
      margin: 0;
      text-align: center;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :where(:host [data-vera-notification-center="read"]),
    :host [data-vera-notification-center="read-all"] {
      box-sizing: border-box;
      min-block-size: 24px;
      margin: 0;
      padding: 2px 8px;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
      cursor: pointer;
    }
    :host [data-vera-notification-center="read"]:enabled:hover,
    :host [data-vera-notification-center="read-all"]:enabled:hover {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host [data-vera-notification-center="read"]:focus-visible,
    :host [data-vera-notification-center="read-all"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host [data-vera-notification-center="read-all"][aria-disabled="true"] {
      opacity: .5;
      cursor: default;
    }
    :where(:host [data-vera-notification-center="count"]:not(:empty)) {
      display: inline-block;
      box-sizing: border-box;
      min-inline-size: 1.5em;
      padding: 0 .4em;
      border-radius: 999px;
      background: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      color: var(--vera-accent-fg,light-dark(#fff,#0c0c10));
      font-size: .85em;
      line-height: 1.5;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    @media (prefers-reduced-motion: no-preference) {
      :host [data-vera-notification-center="popup"][popover] {
        transition: opacity 120ms ease;
      }
      @starting-style {
        :host [data-vera-notification-center="popup"]:popover-open {
          opacity: 0;
        }
      }
    }
    @media (forced-colors: active) {
      :host [data-vera-notification-center="popup"][popover] {
        border-color: CanvasText;
      }
      :where(:host [data-vera-notification-center="row"]) {
        border-inline-start-color: Canvas;
      }
      :host [data-vera-notification-center="row"][data-unread]:not([data-unread="false"]) {
        border-inline-start-color: Highlight;
      }
      :host [data-vera-notification-center="read-all"][aria-disabled="true"] {
        opacity: 1;
        color: GrayText;
        border-color: GrayText;
      }
      :host [data-vera-notification-center="popup"]:focus-visible,
      :host [data-vera-notification-center="read"]:focus-visible,
      :host [data-vera-notification-center="read-all"]:focus-visible {
        outline-color: CanvasText;
      }
      :host [data-vera-notification-center="count"]:not(:empty) {
        forced-color-adjust: none;
        background: Highlight;
        color: HighlightText;
      }
    }
    @supports (position-anchor: --a) {
      :where(:host [data-vera-notification-center="popup"][popover]) {
        position: fixed;
        inset: auto;
        margin: 4px 0;
        position-anchor: var(--_vera-notification-center-anchor);
      }
      :where(:host [data-vera-notification-center="popup"][popover]:is(:popover-open,[data-vera-placed])) {
        position-area: block-end span-inline-start;
        position-area: self-block-end span-self-inline-start;
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
      }
      :where(:host) @position-try --vera-slide {
        top: auto;
        bottom: 0;
      }
      :where(:host [data-vera-notification-center="popup"][data-vera-crossed]) {
        position-area: none;
      }
      :host [data-vera-notification-center="popup"][data-vera-crossed] {
        inset: auto;
        top: anchor(bottom);
        inset-inline-end: anchor(self-end);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host [data-vera-notification-center="popup"][data-vera-crossed][data-placement="block-start"] {
        inset: auto;
        bottom: anchor(top);
        inset-inline-end: anchor(self-end);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host [data-vera-notification-center="popup"][data-vera-crossed][data-placement="inline-end"] {
        inset: auto;
        top: anchor(top);
        inset-inline-start: anchor(self-end);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host [data-vera-notification-center="popup"][data-vera-crossed][data-placement="inline-start"] {
        inset: auto;
        top: anchor(top);
        inset-inline-end: anchor(self-start);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
    }
    :host [data-vera-notification-center="popup"][popover] {
      box-sizing: border-box;
      max-inline-size: calc(100vi - 8px);
      max-block-size: min(32em,100dvb - 8px);
      overflow: auto;
      overscroll-behavior: contain;
    }
    :where(:host([hidden]:not([hidden="until-found"])), [data-vera-notification-center][hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-notification-center')) customElements.define('vera-notification-center', VeraNotificationCenter);

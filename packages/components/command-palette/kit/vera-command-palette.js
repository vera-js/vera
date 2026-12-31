/**
 * @vera-components/command-palette 0.2.5
 *
 * <vera-command-palette>: Finding and running a command over your own links and buttons, in your own <dialog> or popover.
 * How it looks is `static styles`, here. What it does is @vera-components/command-palette/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/command-palette/behavior';

export class VeraCommandPalette extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host [data-vera-command-palette="dialog"]) {
      box-sizing: border-box;
      inline-size: min(40rem,calc(100vw - 32px));
      --_vera-command-palette-above: min(15vh,8rem);
      padding: 0;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: calc(var(--vera-radius,8px) + 4px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
    }
    :host [data-vera-command-palette="dialog"]::backdrop {
      background: var(--vera-command-palette-backdrop,rgb(0 0 0/.45));
    }
    :where(:host [data-vera-command-palette="input"]) {
      box-sizing: border-box;
      inline-size: 100%;
      margin: 0;
      padding: 14px 16px;
      border: 0;
      border-block-end: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: max(1.1em,16px);
    }
    :host [data-vera-command-palette="input"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    :where(:host [data-vera-command-palette="list"]),
    :where(:host [data-vera-command-palette="group"]) {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    :host [data-vera-command-palette="list"] {
      padding: 8px;
      box-sizing: border-box;
      max-block-size: min(24em,60vh);
      overflow: auto;
      overscroll-behavior: contain;
    }
    :where(:host [data-vera-command-palette="group-label"]) {
      display: block;
      margin: 0;
      padding: 8px;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .85em;
      font-weight: 600;
    }
    :where(:host [data-vera-command-palette="option"]) {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 8px;
      inline-size: 100%;
      min-block-size: 32px;
      margin: 0;
      padding: 6px 8px;
      border: 0;
      border-inline-start: 3px solid transparent;
      border-radius: calc(var(--vera-radius,8px) - 4px);
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: start;
      text-decoration: none;
      cursor: pointer;
      overflow-wrap: anywhere;
      scroll-margin-block: 2.5em 8px;
    }
    :where(:host [data-vera-command-palette="option"]) :where(kbd) {
      margin-inline-start: auto;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .85em;
    }
    :where(:host [data-vera-command-palette="option"]) :where(kbd ~ kbd) {
      margin-inline-start: 0;
    }
    :where(:host [data-vera-command-palette="option"]:hover) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host [data-vera-command-palette="option"][aria-selected="true"]) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      border-inline-start-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host [data-vera-command-palette="option"]:is(:disabled,[aria-disabled="true"]) {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      text-decoration: line-through;
      cursor: default;
    }
    :where(:host [data-vera-command-palette="empty"]) {
      margin: 0;
      padding: 16px;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    @media (prefers-reduced-motion: no-preference) {
      :host [data-vera-command-palette="dialog"] {
        transition: opacity 120ms ease;
      }
      @starting-style {
        :host [data-vera-command-palette="dialog"][open] {
          opacity: 0;
        }
      }
    }
    @media (forced-colors: active) {
      :host [data-vera-command-palette="dialog"] {
        border-color: CanvasText;
      }
      :host [data-vera-command-palette="input"]:focus-visible {
        outline-color: CanvasText;
      }
      :where(:host [data-vera-command-palette="option"]) {
        border-inline-start-color: Canvas;
      }
      :host [data-vera-command-palette="option"]:is(:disabled,[aria-disabled="true"]) {
        color: GrayText;
      }
      :host [data-vera-command-palette="option"][aria-selected="true"] {
        forced-color-adjust: none;
        background: Highlight;
        color: HighlightText;
        border-inline-start-color: Highlight;
      }
      :host [data-vera-command-palette="option"][aria-selected="true"] kbd {
        color: HighlightText;
      }
    }
    :host [data-vera-command-palette="dialog"] {
      margin: auto;
      margin-block-start: var(--_vera-command-palette-above,auto);
    }
    :where(:host) :where([data-vera-command-palette="list"], [data-vera-command-palette="group"]) {
      display: flex;
      flex-direction: column;
    }
    :where(:host([hidden]:not([hidden="until-found"])), [data-vera-command-palette][hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-command-palette')) customElements.define('vera-command-palette', VeraCommandPalette);

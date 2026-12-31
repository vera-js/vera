/**
 * @vera-components/toolbar 0.2.6
 *
 * <vera-toolbar>: A toolbar over your own controls, wired in place.
 * How it looks is `static styles`, here. What it does is @vera-components/toolbar/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/toolbar/behavior';

export class VeraToolbar extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
    }
    :host([aria-orientation="vertical"]) {
      flex-direction: column;
      flex-wrap: nowrap;
      align-items: stretch;
    }
    :where(:host) :where([role="separator"]) {
      align-self: stretch;
      margin: 0 2px;
      border: none;
      inline-size: 1px;
      block-size: auto;
      background: var(--vera-border,light-dark(#e4e4ea,#2e2e37));
    }
    :host([aria-orientation="vertical"]) [role="separator"] {
      margin: 2px 0;
      inline-size: auto;
      block-size: 1px;
    }
    :host :is([role="radiogroup"],[role="group"]) {
      display: flex;
      gap: inherit;
    }
    :where(:host) :where(:is([aria-pressed="true"],[role="radio"][aria-checked="true"]):not([data-vera-button])) {
      background: light-dark(color-mix(in srgb,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) 8%,transparent),color-mix(in srgb,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) 14%,transparent));
      box-shadow: inset 0 0 0 1px var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    @media (forced-colors: active) {
      :host :is([aria-pressed="true"],[role="radio"][aria-checked="true"]):not([data-vera-button]):not(:focus-visible) {
        outline: 2px solid Highlight;
        outline-offset: -2px;
      }
      :where(:host) :where([role="separator"]) {
        background: CanvasText;
      }
    }
    @layer vera.vera-works {
      :host([data-vera-toolbar-row]) {
        display: block;
      }
    }
    :host([data-vera-toolbar-row="closed"]) {
      flex-wrap: nowrap;
    }
    :host([data-vera-toolbar-row="measure"]) {
      flex-wrap: nowrap !important;
      white-space: nowrap !important;
      min-inline-size: 0 !important;
      transition: none !important;
    }
    :host([data-vera-toolbar-row="measure"]) > *,
    :host([data-vera-toolbar-row="measure"]) > * > * {
      flex-shrink: 0 !important;
      transition: none !important;
    }
    :host > [data-vera-toolbar-out] {
      display: none !important;
    }
    :host([hidden]:not([hidden="until-found"])),
    :host :is([role="radiogroup"],[role="group"])[hidden]:not([hidden="until-found"]),
    :host([data-vera-toolbar-row][hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-toolbar')) customElements.define('vera-toolbar', VeraToolbar);

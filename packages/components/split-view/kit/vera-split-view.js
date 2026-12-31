/**
 * @vera-components/split-view 0.2.7
 *
 * <vera-split-view>: Panes of the author's own side by side or stacked, with a bar between each two (the APG window splitter) that resizes them by a drag or by keys, within each pane's own CSS bounds; a pane may collapse.
 * How it looks is `static styles`, here. What it does is @vera-components/split-view/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/split-view/behavior';

export class VeraSplitView extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host > [data-vera-part="divider"]) {
      box-sizing: content-box;
      background: var(--vera-border,light-dark(#e4e4ea,#2e2e37)) content-box;
      outline: none;
    }
    :host > [data-vera-part="divider"][aria-orientation="vertical"] {
      inline-size: 1px;
      padding: 0 3px;
    }
    :host > [data-vera-part="divider"][aria-orientation="horizontal"] {
      block-size: 1px;
      padding: 3px 0;
    }
    :where(:host > [data-vera-part="divider"]:focus-visible) {
      background-color: var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    @media (pointer: coarse) {
      :host > [data-vera-part="divider"][aria-orientation="vertical"] {
        padding: 0 11px;
      }
      :host > [data-vera-part="divider"][aria-orientation="horizontal"] {
        padding: 11px 0;
      }
    }
    @media (forced-colors: active) {
      :where(:host > [data-vera-part="divider"]) {
        background-color: CanvasText;
      }
      :host > [data-vera-part="divider"]:focus-visible {
        background-color: Highlight;
        outline-color: Highlight;
      }
    }
    :host {
      display: flex;
      min-inline-size: 0;
      min-block-size: 0;
    }
    :host([orientation="vertical"]) {
      flex-direction: column;
    }
    :host [data-vera-pane] {
      min-inline-size: 0;
      min-block-size: 0;
      overflow: auto;
      box-sizing: border-box;
    }
    :host > [data-vera-part="divider"] {
      flex: none;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
    }
    :host > [data-vera-part="divider"][aria-orientation="vertical"]:not([aria-disabled="true"]) {
      cursor: col-resize;
    }
    :host > [data-vera-part="divider"][aria-orientation="horizontal"]:not([aria-disabled="true"]) {
      cursor: row-resize;
    }
    :host > [data-vera-part="divider"][hidden] {
      display: none;
    }
    :host [data-vera-pane][data-vera-shut] {
      min-width: 0 !important;
      min-height: 0 !important;
    }
    :host [data-vera-pane][data-vera-shut="all"]:is(:not([hidden]),[hidden="until-found"]) {
      display: block !important;
      margin: 0 !important;
      padding: 0 !important;
      border: 0 !important;
      overflow: hidden !important;
    }
    :host [data-vera-shut="all"][hidden="until-found"] {
      content-visibility: hidden !important;
    }
    :host [data-vera-shut="all"]:not([hidden="until-found"]) {
      visibility: hidden !important;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-split-view')) customElements.define('vera-split-view', VeraSplitView);

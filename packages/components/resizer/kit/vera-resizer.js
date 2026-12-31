/**
 * @vera-components/resizer 0.2.3
 *
 * <vera-resizer>: A bar you write between two elements, which resizes one of them by a drag or by keys, within that element's own CSS bounds; no element of its own.
 * How it looks is `static styles`, here. What it does is @vera-components/resizer/behavior, and what stands in it is the page's own.
 * The same as a mark on an element of the page's: the package's own import.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { setup } from '@vera-components/resizer/behavior';

const options = { tag: 'vera-resizer', attributes: ['collapsible', 'step-sizes', 'value-text', 'collapsed-text'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraResizer extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      display: block;
      box-sizing: content-box;
      background: var(--vera-border,light-dark(#e4e4ea,#2e2e37)) content-box;
      outline: none;
    }
    :host([aria-orientation="vertical"]) {
      inline-size: 1px;
      padding: 0 3px;
    }
    :host(:not([aria-orientation="vertical"])) {
      block-size: 1px;
      padding: 3px 0;
    }
    :host(:focus-visible) {
      background-color: var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    @media (pointer: coarse) {
      :host([aria-orientation="vertical"]) {
        padding: 0 11px;
      }
      :host(:not([aria-orientation="vertical"])) {
        padding: 11px 0;
      }
    }
    @media (forced-colors: active) {
      :host {
        background-color: CanvasText;
      }
      :host(:focus-visible) {
        background-color: Highlight;
        outline-color: Highlight;
      }
    }
    :host {
      flex: none;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
    }
    :host([aria-orientation="vertical"]) {
      cursor: col-resize;
    }
    :host(:not([aria-orientation="vertical"])) {
      cursor: row-resize;
    }
    :host([aria-disabled="true"]) {
      cursor: default;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-resizer')) customElements.define('vera-resizer', VeraResizer);

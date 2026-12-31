/**
 * @vera-components/data-grid 0.2.4
 *
 * <vera-data-grid>: Your own table, its cells gone through by the arrow keys with one tab stop, edited in a field laid over the cell, and, by an entry of its own, its rows filtered by a search field of yours.
 * How it looks is `static styles`, here. What it does is @vera-components/data-grid/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/data-grid/behavior';

export class VeraDataGrid extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host table[data-vera-data-grid] :where(td, th):focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    :host table[data-vera-data-grid] :where(td, th)[tabindex] {
      scroll-margin-block-start: 3.5em;
    }
    :host [data-vera-data-grid][data-vera-part="editor"] {
      position: absolute;
      z-index: 3;
      box-sizing: border-box;
    }
    :host [data-vera-data-grid][data-vera-part="editor"] > :is(input,select,textarea) {
      box-sizing: border-box;
      inline-size: 100%;
      block-size: 100%;
      margin: 0;
      padding: .25em .5em;
      border: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
    }
    :host [data-vera-data-grid][data-vera-part="editor"] > [aria-invalid="true"] {
      border-color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host [data-vera-data-grid][data-vera-part="editor"] > [data-vera-part="message"] {
      position: absolute;
      inset-block-start: 100%;
      inset-inline-start: 0;
      padding: .25em .5em;
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
      font: inherit;
      inline-size: max-content;
      max-inline-size: 20em;
    }
  `;
}

if (!customElements.get('vera-data-grid')) customElements.define('vera-data-grid', VeraDataGrid);

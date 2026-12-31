/**
 * @vera-components/toc 0.2.4
 *
 * <vera-toc>: Links to the headings of a page, yours, with the one being read marked as current.
 * How it looks is `static styles`, here. What it does is @vera-components/toc/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/toc/behavior';

export class VeraToc extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host nav :is(ol,ul)),
    :where(:host nav[data-vera-toc] :is(ol,ul)) {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    :where(:host nav li :is(ol,ul)),
    :where(:host nav[data-vera-toc] li :is(ol,ul)) {
      padding-inline-start: 1em;
    }
    :where(:host a[href*="#"]) {
      display: block;
      box-sizing: border-box;
      min-block-size: 24px;
      padding: .25em .75em;
      border-inline-start: 2px solid transparent;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      text-decoration: none;
      overflow-wrap: anywhere;
    }
    :where(:host a[href*="#"]:hover) {
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:host a[href*="#"][aria-current="true"]) {
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host a[href*="#"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
      border-radius: calc(var(--vera-radius,8px) * .5);
    }
    @media (forced-colors: active) {
      :where(:host a[href*="#"]) {
        border-color: Canvas;
      }
      :host a[href*="#"][aria-current="true"] {
        border-color: Highlight;
      }
    }
    :host a[href*="#"][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-toc')) customElements.define('vera-toc', VeraToc);

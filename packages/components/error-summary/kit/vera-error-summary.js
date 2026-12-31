/**
 * @vera-components/error-summary 0.2.0
 *
 * <vera-error-summary>: GOV.UK's error summary over your own form.
 * How it looks is `static styles`, here. What it does is @vera-components/error-summary/behavior, and what stands in it is the page's own.
 * The same as a mark on an element of the page's: the package's own import.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { setup } from '@vera-components/error-summary/behavior';

const options = { tag: 'vera-error-summary', attributes: ['for'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraErrorSummary extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      display: block;
      box-sizing: border-box;
      padding: 1em;
      border: 2px solid var(--vera-danger,light-dark(#c4321c,#ff7a66));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host(:focus) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host > :is(h1, h2, h3, h4, h5, h6) {
      margin: 0 0 .5em;
      font-size: 1.125em;
    }
    :host :is(ul, ol) {
      margin: 0;
      padding: 0;
      padding-inline-start: 1.25em;
    }
    :host :is(ul, ol) > li > a {
      display: inline-block;
      box-sizing: border-box;
      min-block-size: 24px;
      padding-block: .125em;
      color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
      font-weight: 600;
      text-underline-offset: .2em;
    }
    :host :is(ul, ol) > li > a:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 1px;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-error-summary')) customElements.define('vera-error-summary', VeraErrorSummary);

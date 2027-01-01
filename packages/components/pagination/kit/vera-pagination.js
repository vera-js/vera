/**
 * @vera-components/pagination 0.2.2
 *
 * <vera-pagination>: A look for your own <nav> of page links, and the one function that says which pages a row shows.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-pagination', attributes: [], foreignNodes: 'preserve', ownsChildren: true };

export class VeraPagination extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: contents;
    }
    :host > nav > :is(ol, ul) {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: .25em;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    :host > nav > :is(ol, ul) > li {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-variant-numeric: tabular-nums;
    }
    :host > nav > :is(ol, ul) > li > :is(a, button) {
      display: inline-grid;
      place-items: center;
      box-sizing: border-box;
      min-inline-size: max(24px,2.25em);
      min-block-size: max(24px,2.25em);
      padding-inline: .5em;
      border: 1px solid transparent;
      border-radius: var(--vera-radius,8px);
      background: none;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
      text-decoration: none;
      cursor: pointer;
    }
    :host > nav > :is(ol, ul) > li > :is(a[href], button:enabled):hover {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host > nav > :is(ol, ul) > li > :is(a, button):focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 1px;
    }
    :host > nav > :is(ol, ul) > li > [aria-current="page"] {
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      font-weight: 700;
    }
    :host > nav > :is(ol, ul) > li > :is(button:disabled, a:not([href]):not([aria-current])) {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      opacity: .5;
      cursor: default;
    }
    :host > nav > form {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: .25em .75em;
      margin-block: .5em 0;
    }
    :host > nav > form :is(select, input, button) {
      box-sizing: border-box;
      min-block-size: max(24px,2.25em);
      padding-inline: .5em;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
      font-variant-numeric: tabular-nums;
    }
    :host > nav > form input {
      inline-size: 5em;
    }
    :host > nav > form :is(select, input, button):focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 1px;
    }
    @media (forced-colors: active) {
      :host > nav > :is(ol, ul) > li > [aria-current="page"] {
        border-color: Highlight;
      }
    }
    :host > nav :is(ol, ul, li, a, button, form)[hidden]:not([hidden="until-found"]) {
      display: none;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-pagination')) customElements.define('vera-pagination', VeraPagination);

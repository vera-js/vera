/**
 * @vera-components/nav 0.2.5
 *
 * <vera-nav>: A look for your own navigation list, its groups native details.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-nav', attributes: ['orientation'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraNav extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: contents;
    }
    :host > nav > :is(ul, ol),
    :host > nav li > details > :is(ul, ol) {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    :host > nav > :is(ul, ol) > li > details > :is(ul, ol),
    :host > nav li > details > :is(ul, ol) > li > details > :is(ul, ol) {
      padding-inline-start: 1em;
    }
    :host > nav > :is(ul, ol) > li > a,
    :host > nav li > details > :is(ul, ol) > li > a,
    :host > nav > :is(ul, ol) > li > details > summary,
    :host > nav li > details > :is(ul, ol) > li > details > summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: .5em;
      box-sizing: border-box;
      min-block-size: max(24px,2.25em);
      padding: .375em .75em;
      border-inline-start: 3px solid transparent;
      border-radius: var(--vera-radius,8px);
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      text-decoration: none;
      cursor: pointer;
      list-style: none;
      overflow-wrap: anywhere;
    }
    :host > nav > :is(ul, ol) > li > details > summary::-webkit-details-marker,
    :host > nav li > details > :is(ul, ol) > li > details > summary::-webkit-details-marker {
      display: none;
    }
    :host > nav > :is(ul, ol) > li > details > summary::after,
    :host > nav li > details > :is(ul, ol) > li > details > summary::after {
      content: "";
      flex: none;
      box-sizing: border-box;
      inline-size: .4em;
      block-size: .4em;
      border: solid currentColor;
      border-width: 0 .125em .125em 0;
      transform: translateY(-25%) rotate(45deg);
    }
    :host > nav > :is(ul, ol) > li > details[open] > summary::after,
    :host > nav li > details > :is(ul, ol) > li > details[open] > summary::after {
      transform: translateY(25%) rotate(225deg);
    }
    :host > nav > :is(ul, ol) > li > a:hover,
    :host > nav li > details > :is(ul, ol) > li > a:hover,
    :host > nav > :is(ul, ol) > li > details > summary:hover,
    :host > nav li > details > :is(ul, ol) > li > details > summary:hover {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host > nav > :is(ul, ol) > li > a:focus-visible,
    :host > nav li > details > :is(ul, ol) > li > a:focus-visible,
    :host > nav > :is(ul, ol) > li > details > summary:focus-visible,
    :host > nav li > details > :is(ul, ol) > li > details > summary:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    :host > nav > :is(ul, ol) > li > a[aria-current]:where(:not([aria-current="false"])),
    :host > nav li > details > :is(ul, ol) > li > a[aria-current]:where(:not([aria-current="false"])),
    :host > nav > :is(ul, ol) > li > details:not([open]):has([aria-current]:where(:not([aria-current="false"]))) > summary,
    :host > nav li > details > :is(ul, ol) > li > details:not([open]):has([aria-current]:where(:not([aria-current="false"]))) > summary {
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font-weight: 600;
    }
    :host(:where([orientation="horizontal"])) > nav > :is(ul, ol),
    :host(:where([orientation="horizontal"])) > nav li > details > :is(ul, ol) {
      flex-flow: row wrap;
    }
    :host(:where([orientation="horizontal"])) > nav > :is(ul, ol) > li > a,
    :host(:where([orientation="horizontal"])) > nav li > details > :is(ul, ol) > li > a {
      border-inline-start: 0;
      border-block-end: 3px solid transparent;
    }
    :host(:where([orientation="horizontal"])) > nav > :is(ul, ol) > li > a[aria-current]:where(:not([aria-current="false"])),
    :host(:where([orientation="horizontal"])) > nav li > details > :is(ul, ol) > li > a[aria-current]:where(:not([aria-current="false"])) {
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    @media (forced-colors: active) {
      :host > nav > :is(ul, ol) > li > a,
      :host > nav li > details > :is(ul, ol) > li > a,
      :host > nav > :is(ul, ol) > li > details > summary,
      :host > nav li > details > :is(ul, ol) > li > details > summary {
        border-color: Canvas;
      }
      :host > nav > :is(ul, ol) > li > a[aria-current]:where(:not([aria-current="false"])),
      :host > nav li > details > :is(ul, ol) > li > a[aria-current]:where(:not([aria-current="false"])),
      :host > nav > :is(ul, ol) > li > details:not([open]):has([aria-current]:where(:not([aria-current="false"]))) > summary,
      :host > nav li > details > :is(ul, ol) > li > details:not([open]):has([aria-current]:where(:not([aria-current="false"]))) > summary {
        border-color: Highlight;
      }
    }
    :host > nav > :is(ul, ol)[hidden]:not([hidden="until-found"]),
    :host > nav li > details > :is(ul, ol)[hidden]:not([hidden="until-found"]),
    :host > nav > :is(ul, ol) > li > a[hidden]:not([hidden="until-found"]),
    :host > nav li > details > :is(ul, ol) > li > a[hidden]:not([hidden="until-found"]),
    :host > nav > :is(ul, ol) > li > details > summary[hidden]:not([hidden="until-found"]),
    :host > nav li > details > :is(ul, ol) > li > details > summary[hidden]:not([hidden="until-found"]) {
      display: none;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-nav')) customElements.define('vera-nav', VeraNav);

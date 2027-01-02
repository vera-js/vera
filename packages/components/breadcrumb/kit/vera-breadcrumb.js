/**
 * @vera-components/breadcrumb 0.2.5
 *
 * <vera-breadcrumb>: A look for your own <nav> of links that says where a page is in the site.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-breadcrumb', attributes: ['divider'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraBreadcrumb extends define({ ...options, shadow: false, register: false }, () => undefined) {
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
      display: inline-flex;
      align-items: center;
      gap: .25em;
      min-inline-size: 0;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :host > nav > :is(ol, ul) > li > a {
      display: inline-flex;
      align-items: center;
      min-block-size: 24px;
      padding-inline: .25em;
      border-radius: calc(var(--vera-radius,8px) * .5);
      color: inherit;
      text-underline-offset: .2em;
    }
    :host > nav > :is(ol, ul) > li > a:hover {
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host > nav > :is(ol, ul) > li > a:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 1px;
    }
    :host > nav > :is(ol, ul) > li > [aria-current="page"] {
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font-weight: 600;
      text-decoration: none;
      padding-inline: .25em;
    }
    :host(:not([divider])) > nav > :is(ol, ul) > li:where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"]))))::before {
      content: "";
      flex: none;
      box-sizing: border-box;
      inline-size: .4em;
      block-size: .4em;
      margin-inline: .25em;
      border: solid currentColor;
      border-width: 1.5px 1.5px 0 0;
      transform: rotate(45deg);
    }
    :host(:not([divider])) > nav > :is(ol, ul) > li:where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"])))):dir(rtl)::before {
      transform: rotate(45deg) scale(-1);
    }
    :host([divider="slash"]) > nav > :is(ol, ul) > li:where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"]))))::before {
      content: "/";
      content: "/" / "";
    }
    :host > nav :is(ol, ul, li, a)[hidden]:not([hidden="until-found"]) {
      display: none;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-breadcrumb')) customElements.define('vera-breadcrumb', VeraBreadcrumb);

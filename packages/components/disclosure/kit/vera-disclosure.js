/**
 * @vera-components/disclosure 0.2.4
 *
 * <vera-disclosure>: A look for your own <details>.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-disclosure', attributes: ['variant', 'accordion'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraDisclosure extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: contents;
    }
    :host([accordion]) {
      display: block;
    }
    :host > details > summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: .75em;
      box-sizing: border-box;
      min-block-size: 24px;
      padding: .625em .75em;
      border-radius: var(--vera-radius,8px);
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font-weight: 600;
      cursor: pointer;
      list-style: none;
    }
    :host > details > summary::-webkit-details-marker {
      display: none;
    }
    :host > details > summary > :is(h2, h3, h4, h5, h6) {
      margin: 0;
      font: inherit;
    }
    :host > details > summary::after {
      content: "";
      flex: none;
      box-sizing: border-box;
      inline-size: .5em;
      block-size: .5em;
      margin: 0 .25em;
      border: solid currentColor;
      border-width: 0 .125em .125em 0;
      transform: translateY(-25%) rotate(45deg);
    }
    :host > details[open] > summary::after {
      transform: translateY(25%) rotate(225deg);
    }
    :host > details > summary:hover {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host > details > summary:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host([variant="box"]) > details {
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
    }
    :host([accordion]) {
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
    }
    :host([accordion]) > details:not([hidden]) ~ details {
      border-block-start: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
    }
    :host > details > :not(summary) {
      margin-inline: .75em;
    }
    @media (prefers-reduced-motion: no-preference) {
      :host > details > summary::after {
        transition: transform .16s ease;
      }
      @supports (interpolate-size: allow-keywords) and selector(::details-content) {
        :host > details {
          interpolate-size: allow-keywords;
        }
        :host > details::details-content {
          display: flow-root;
          block-size: 0;
          overflow-y: clip;
          transition: block-size .16s ease, content-visibility .16s allow-discrete;
        }
        :host > details[open]::details-content {
          block-size: auto;
          overflow-y: visible;
          transition: block-size .16s ease, content-visibility .16s allow-discrete, overflow-y 0s .16s allow-discrete;
        }
      }
    }
    @media (forced-colors: active) {
      :host > details > summary:focus-visible {
        outline-color: Highlight;
      }
    }
    :host > details > summary[hidden]:not([hidden="until-found"]),
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-disclosure')) customElements.define('vera-disclosure', VeraDisclosure);

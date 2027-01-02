/**
 * @vera-components/empty-state 0.2.4
 *
 * <vera-empty-state>: What a view says when it has nothing yet, on the markup you write.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-empty-state', attributes: [], foreignNodes: 'preserve', ownsChildren: true };

export class VeraEmptyState extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: .5em;
      box-sizing: border-box;
      padding: clamp(2em,10%,3em) clamp(1em,5%,2em);
      text-align: center;
    }
    vera-card > :host,
    [data-vera-card] > :host {
      padding: 0;
    }
    :host > [data-vera-part="icon"]:not(img) {
      display: grid;
      place-items: center;
      inline-size: 2.5em;
      block-size: 2.5em;
      margin-block-end: .5em;
      border-radius: var(--vera-radius,8px);
      background: color-mix(in srgb,var(--vera-fg,light-dark(#0f0f14,#f2f2f5)) 8%,transparent);
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: 1.25em;
    }
    :host > img[data-vera-part="icon"] {
      inline-size: 3em;
      block-size: 3em;
      margin-block-end: .5em;
      object-fit: contain;
    }
    :host > :is(h2, h3, h4) {
      margin: 0;
      font-size: 1.125em;
      font-weight: 600;
      line-height: 1.3;
    }
    :host > p {
      max-inline-size: 40ch;
      margin: 0;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .875em;
      text-wrap: balance;
    }
    :host > [data-vera-part="actions"] {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: .75em;
      margin-block-start: .75em;
    }
    :host > [data-vera-part="icon"]:not(img)[hidden]:not([hidden="until-found"]),
    :host > [data-vera-part="actions"][hidden]:not([hidden="until-found"]),
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-empty-state')) customElements.define('vera-empty-state', VeraEmptyState);

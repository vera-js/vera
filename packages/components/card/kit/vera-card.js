/**
 * @vera-components/card 0.2.3
 *
 * <vera-card>: A surface for one thing on the markup you write.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-card', attributes: ['variant'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraCard extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 1em;
      box-sizing: border-box;
      padding: var(--vera-card-padding,1.5em);
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: calc(var(--vera-radius,8px) * 1.5);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      overflow-wrap: anywhere;
    }
    :host([variant="raised"]) {
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
    }
    :host > [data-vera-part="header"] {
      display: flex;
      flex-direction: column;
      gap: .25em;
    }
    :host [data-vera-part="title"] {
      margin: 0;
      font-size: 1.125em;
      font-weight: 600;
      line-height: 1.3;
    }
    :host [data-vera-part="description"] {
      margin: 0;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .875em;
    }
    :host > [data-vera-part="footer"] {
      display: flex;
      flex-wrap: wrap;
      gap: .75em;
      align-items: center;
      margin-block-start: auto;
    }
    :host > [data-vera-part="media"] {
      display: block;
      margin-inline: calc(-1 * var(--vera-card-padding,1.5em));
      max-inline-size: none;
      inline-size: calc(100% + 2 * var(--vera-card-padding,1.5em));
    }
    :host > [data-vera-part="media"]:first-child {
      margin-block-start: calc(-1 * var(--vera-card-padding,1.5em));
      border-start-start-radius: calc(calc(var(--vera-radius,8px) * 1.5) - 1px);
      border-start-end-radius: calc(calc(var(--vera-radius,8px) * 1.5) - 1px);
    }
    :host > [data-vera-part="media"]:last-child {
      margin-block-end: calc(-1 * var(--vera-card-padding,1.5em));
      border-end-start-radius: calc(calc(var(--vera-radius,8px) * 1.5) - 1px);
      border-end-end-radius: calc(calc(var(--vera-radius,8px) * 1.5) - 1px);
    }
    :host [data-vera-part="link"]::after {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: calc(calc(var(--vera-radius,8px) * 1.5) - 1px);
    }
    @supports selector(:has(*)) {
      :host [data-vera-part="link"]:focus-visible {
        outline: none;
      }
      :host(:has([data-vera-part="link"]:focus-visible)) {
        outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
        outline-offset: 2px;
      }
    }
    :host :is(a, button, input, select, textarea, summary):not([data-vera-part="link"]) {
      position: relative;
      z-index: 1;
    }
    :host > [data-vera-part="header"][hidden]:not([hidden="until-found"]),
    :host > [data-vera-part="footer"][hidden]:not([hidden="until-found"]),
    :host > [data-vera-part="media"][hidden]:not([hidden="until-found"]),
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-card')) customElements.define('vera-card', VeraCard);

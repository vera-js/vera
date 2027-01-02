/**
 * @vera-components/stat 0.2.4
 *
 * <vera-stat>: Figures on the dl you write.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-stat', attributes: ['sense'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraStat extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: contents;
    }
    :host > dl {
      display: grid;
      grid-template-columns: repeat(auto-fit,minmax(min(10em,100%),1fr));
      gap: 1.5em;
      margin: 0;
    }
    :host > dl > div {
      display: flex;
      flex-direction: column;
      gap: .25em;
      min-inline-size: 0;
    }
    :host > dl > div > dt {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .875em;
    }
    :host > dl > div > dd {
      margin: 0;
      font-size: 1.5em;
      font-weight: 600;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
    }
    :host > dl > div > dd[data-vera-part="change"] {
      --_vera-stat-tone: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      display: inline-flex;
      align-items: center;
      gap: .3em;
      color: var(--_vera-stat-tone);
      font-size: .875em;
      font-weight: 500;
    }
    :host > dl > div > dd[data-vera-part="change"][data-vera-trend="up"] {
      --_vera-stat-tone: var(--vera-success,light-dark(#1a7f37,#4ac26b));
    }
    :host > dl > div > dd[data-vera-part="change"][data-vera-trend="down"] {
      --_vera-stat-tone: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host > dl > div > dd[data-vera-part="change"][data-vera-trend="up"][data-vera-sense="inverse"],
    :host([sense="inverse"]) > dl > div > dd[data-vera-part="change"][data-vera-trend="up"] {
      --_vera-stat-tone: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host > dl > div > dd[data-vera-part="change"][data-vera-trend="down"][data-vera-sense="inverse"],
    :host([sense="inverse"]) > dl > div > dd[data-vera-part="change"][data-vera-trend="down"] {
      --_vera-stat-tone: var(--vera-success,light-dark(#1a7f37,#4ac26b));
    }
    :host > dl > div > dd[data-vera-part="change"]:where([data-vera-trend="up"], [data-vera-trend="down"], [data-vera-trend="flat"])::before {
      content: "";
      flex: none;
      inline-size: .6em;
      block-size: .6em;
      background: currentColor;
    }
    :host > dl > div > dd[data-vera-part="change"][data-vera-trend="up"]::before {
      clip-path: polygon(50% 5%,100% 90%,0 90%);
    }
    :host > dl > div > dd[data-vera-part="change"][data-vera-trend="down"]::before {
      clip-path: polygon(0 10%,100% 10%,50% 95%);
    }
    :host > dl > div > dd[data-vera-part="change"][data-vera-trend="flat"]::before {
      block-size: .15em;
    }
    @media (forced-colors: active) {
      :host > dl > div > dd[data-vera-part="change"]::before {
        forced-color-adjust: none;
        background: CanvasText;
      }
    }
    :host > dl[hidden]:not([hidden="until-found"]),
    :host > dl > div[hidden]:not([hidden="until-found"]),
    :host > dl > div > dd[data-vera-part="change"][hidden]:not([hidden="until-found"]),
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-stat')) customElements.define('vera-stat', VeraStat);

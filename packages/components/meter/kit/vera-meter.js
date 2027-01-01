/**
 * @vera-components/meter 0.2.3
 *
 * <vera-meter>: A look on the native meter you write.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-meter', attributes: [], foreignNodes: 'preserve', ownsChildren: true };

export class VeraMeter extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: contents;
    }
    :host > meter {
      --_vera-meter-fill: var(--vera-success,light-dark(#1a7f37,#4ac26b));
      appearance: none;
      box-sizing: border-box;
      inline-size: var(--vera-meter-width,10em);
      block-size: .5em;
      margin: 0;
      border: 0;
      border-radius: 999px;
      background: color-mix(in srgb,var(--vera-fg,light-dark(#0f0f14,#f2f2f5)) 10%,transparent);
      box-shadow: inset 0 0 0 1px var(--vera-border-control,light-dark(#8a8a96,#686874));
      overflow: hidden;
      vertical-align: middle;
    }
    :host > meter:not([low], [high], [optimum]) {
      --_vera-meter-fill: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host > meter::-webkit-meter-bar {
      block-size: 100%;
      border: 0;
      border-radius: inherit;
      background: none;
    }
    :host > meter::-webkit-meter-optimum-value {
      border-radius: inherit;
      background: var(--_vera-meter-fill);
    }
    :host > meter::-webkit-meter-suboptimum-value {
      border-radius: inherit;
      background: var(--vera-warning,light-dark(#8a5a00,#e3b341));
    }
    :host > meter::-webkit-meter-even-less-good-value {
      border-radius: inherit;
      background: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host > meter:-moz-meter-sub-optimum {
      --_vera-meter-fill: var(--vera-warning,light-dark(#8a5a00,#e3b341));
    }
    :host > meter:-moz-meter-sub-sub-optimum {
      --_vera-meter-fill: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host > meter::-moz-meter-bar {
      border-radius: inherit;
      background: var(--_vera-meter-fill);
    }
    @media (forced-colors: active) {
      :host > meter {
        forced-color-adjust: none;
        background: Canvas;
        box-shadow: inset 0 0 0 1px CanvasText;
        --_vera-meter-fill: Highlight;
      }
      :host > meter::-webkit-meter-suboptimum-value {
        background: Highlight;
      }
      :host > meter::-webkit-meter-even-less-good-value {
        background: Highlight;
      }
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-meter')) customElements.define('vera-meter', VeraMeter);

/**
 * @vera-components/color-swatch 0.2.4
 *
 * <vera-color-swatch>: A look for your own button, checkbox or radio that stands for a color.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-color-swatch', attributes: [], foreignNodes: 'preserve', ownsChildren: true };

export class VeraColorSwatch extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: contents;
    }
    :host > label {
      display: inline-flex;
      align-items: center;
      gap: .5em;
      min-block-size: 24px;
      cursor: pointer;
    }
    :host > button,
    :host > span,
    :host > label > input:is([type="checkbox"], [type="radio"]) {
      appearance: none;
      flex: none;
      box-sizing: border-box;
      inline-size: max(24px,var(--vera-color-swatch-size,2em));
      block-size: max(24px,var(--vera-color-swatch-size,2em));
      margin: 0;
      padding: 0;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      font-size: inherit;
      cursor: pointer;
      background: linear-gradient(var(--vera-color-swatch-color,transparent),var(--vera-color-swatch-color,transparent)), repeating-conic-gradient(var(--vera-border,light-dark(#e4e4ea,#2e2e37)) 0 25%,var(--vera-surface,light-dark(#fff,#17171c)) 0 50%) 0 0/12px 12px;
      forced-color-adjust: none;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    :host > span {
      display: inline-block;
      cursor: auto;
    }
    :host > label:has(>input:disabled) {
      cursor: default;
    }
    :host > button:is(:checked, [aria-pressed="true"]),
    :host > span:is(:checked, [aria-pressed="true"]),
    :host > label > input:is([type="checkbox"], [type="radio"]):is(:checked, [aria-pressed="true"]) {
      box-shadow: 0 0 0 2px var(--vera-bg,light-dark(#fff,#0c0c10)), 0 0 0 4px var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host > button:focus-visible,
    :host > span:focus-visible,
    :host > label > input:is([type="checkbox"], [type="radio"]):focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host > button:is(:checked, [aria-pressed="true"]):focus-visible,
    :host > span:is(:checked, [aria-pressed="true"]):focus-visible,
    :host > label > input:is([type="checkbox"], [type="radio"]):is(:checked, [aria-pressed="true"]):focus-visible {
      outline-offset: 6px;
    }
    :host > button:is(:disabled, [aria-disabled="true"]),
    :host > span:is(:disabled, [aria-disabled="true"]),
    :host > label > input:is([type="checkbox"], [type="radio"]):is(:disabled, [aria-disabled="true"]) {
      background: linear-gradient(to top right,transparent calc(50% - 2px),var(--vera-bg,light-dark(#fff,#0c0c10)) calc(50% - 2px) calc(50% - 1px),var(--vera-fg,light-dark(#0f0f14,#f2f2f5)) calc(50% - 1px) calc(50% + 1px),var(--vera-bg,light-dark(#fff,#0c0c10)) calc(50% + 1px) calc(50% + 2px),transparent calc(50% + 2px)), linear-gradient(var(--vera-color-swatch-color,transparent),var(--vera-color-swatch-color,transparent)), repeating-conic-gradient(var(--vera-border,light-dark(#e4e4ea,#2e2e37)) 0 25%,var(--vera-surface,light-dark(#fff,#17171c)) 0 50%) 0 0/12px 12px;
      cursor: default;
    }
    @media (forced-colors: active) {
      :host > button,
      :host > span,
      :host > label > input:is([type="checkbox"], [type="radio"]) {
        border-color: CanvasText;
      }
      :host > button:is(:checked, [aria-pressed="true"]),
      :host > span:is(:checked, [aria-pressed="true"]),
      :host > label > input:is([type="checkbox"], [type="radio"]):is(:checked, [aria-pressed="true"]) {
        box-shadow: 0 0 0 2px Canvas, 0 0 0 4px CanvasText;
      }
      :host > button:is(:disabled, [aria-disabled="true"]),
      :host > span:is(:disabled, [aria-disabled="true"]),
      :host > label > input:is([type="checkbox"], [type="radio"]):is(:disabled, [aria-disabled="true"]) {
        background: linear-gradient(to top right,transparent calc(50% - 2px),Canvas calc(50% - 2px) calc(50% - 1px),GrayText calc(50% - 1px) calc(50% + 1px),Canvas calc(50% + 1px) calc(50% + 2px),transparent calc(50% + 2px)), linear-gradient(var(--vera-color-swatch-color,transparent),var(--vera-color-swatch-color,transparent)), repeating-conic-gradient(var(--vera-border,light-dark(#e4e4ea,#2e2e37)) 0 25%,var(--vera-surface,light-dark(#fff,#17171c)) 0 50%) 0 0/12px 12px;
      }
      :host > button:focus-visible,
      :host > span:focus-visible,
      :host > label > input:is([type="checkbox"], [type="radio"]):focus-visible {
        outline-color: Highlight;
      }
    }
    :host > *[hidden]:not([hidden="until-found"]) {
      display: none;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-color-swatch')) customElements.define('vera-color-swatch', VeraColorSwatch);

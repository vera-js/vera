/**
 * @vera-components/chip 0.2.1
 *
 * <vera-chip>: A look for your own chip.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-chip', attributes: [], foreignNodes: 'preserve', ownsChildren: true };

export class VeraChip extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host > label {
      display: contents;
      border-radius: inherit;
      cursor: inherit;
    }
    :host {
      position: relative;
      isolation: isolate;
      display: inline-flex;
      align-items: center;
      gap: .375em;
      box-sizing: border-box;
      max-inline-size: 100%;
      min-block-size: max(26px,2em);
      padding-inline: .75em;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: 999px;
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font-size: .875em;
      line-height: 1.25;
      overflow-wrap: anywhere;
    }
    :host > [data-vera-part="start"],
    :host > label > [data-vera-part="start"] {
      flex: none;
      display: inline-grid;
      place-items: center;
      inline-size: 1.5em;
      block-size: 1.5em;
      margin-inline-start: -.375em;
      border-radius: 50%;
      object-fit: cover;
    }
    :host > button,
    :host > label > button {
      flex: none;
      display: inline-grid;
      place-items: center;
      box-sizing: border-box;
      inline-size: 24px;
      block-size: 24px;
      margin-inline-end: -.5em;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    :host > button:empty::before,
    :host > label > button:empty::before {
      content: "×";
      content: "×" / "";
      font-size: 1.25em;
      line-height: 1;
    }
    :host > button:enabled:hover,
    :host > label > button:enabled:hover {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host > button:focus-visible,
    :host > label > button:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 0;
    }
    :host(:has(> label)) {
      padding-inline-start: 1.875em;
      cursor: pointer;
    }
    :host > label > input:is([type="checkbox"], [type="radio"]) {
      appearance: none;
      position: absolute;
      z-index: -1;
      inset: -1px;
      box-sizing: border-box;
      inline-size: calc(100% + 2px);
      block-size: calc(100% + 2px);
      margin: 0;
      border: 2px solid transparent;
      border-radius: inherit;
      font-size: inherit;
      cursor: inherit;
    }
    :host(:hover) > label > input:enabled {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host > label > input:is([type="checkbox"], [type="radio"]):checked {
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host > label > input:is([type="checkbox"], [type="radio"]):checked::before {
      content: "";
      position: absolute;
      inset-block-start: calc(50% - .3em);
      inset-inline-start: .625em;
      box-sizing: border-box;
      inline-size: .75em;
      block-size: .4em;
      border: solid var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      border-width: 0 0 .15em .15em;
      transform: rotate(-45deg);
    }
    :host > label > input:is([type="checkbox"], [type="radio"]):focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host(:has(> label > input:disabled)) {
      opacity: .5;
      cursor: default;
    }
    @media (forced-colors: active) {
      :host > label > input:is([type="checkbox"], [type="radio"]) {
        border: 1px solid ButtonText;
      }
      :host > label > input:is([type="checkbox"], [type="radio"]):disabled {
        border-color: GrayText;
      }
      :host > label > input:is([type="checkbox"], [type="radio"]):checked {
        border: 2px solid Highlight;
      }
      :host > label > input:is([type="checkbox"], [type="radio"]):checked::before {
        border-color: CanvasText;
      }
      :host(:has(> label > input:disabled)) {
        opacity: 1;
        color: GrayText;
        border-color: GrayText;
      }
    }
    :host([hidden]:not([hidden="until-found"])),
    :host > [hidden]:not([hidden="until-found"]),
    :host > label > [hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-chip')) customElements.define('vera-chip', VeraChip);

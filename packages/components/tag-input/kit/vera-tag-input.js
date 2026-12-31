/**
 * @vera-components/tag-input 0.2.3
 *
 * <vera-tag-input>: Your own checkboxes and text input, wired in place as a tag field.
 * How it looks is `static styles`, here. What it does is @vera-components/tag-input/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/tag-input/behavior';

export class VeraTagInput extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host) {
      display: block;
    }
    :where(:host) :where([data-vera-part="list"]:has(> [data-vera-tag-input-part="tag"])) {
      display: flex;
      flex-wrap: wrap;
      gap: .375em;
      list-style: none;
      margin: 0 0 .5em;
      padding: 0;
    }
    :where(:host [data-vera-tag-input-part="tag"]) {
      display: inline-flex;
      align-items: center;
      gap: .25em;
      box-sizing: border-box;
      max-inline-size: 100%;
      padding-inline: .625em .125em;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      overflow-wrap: anywhere;
    }
    :where(:host [data-vera-part="remove"][data-vera-tag-input-part]) {
      display: inline-grid;
      place-items: center;
      flex: none;
      box-sizing: border-box;
      inline-size: max(24px,1.75em);
      block-size: max(24px,1.75em);
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: calc(var(--vera-radius,8px) * .5);
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    :host [data-vera-part="remove"][data-vera-tag-input-part]:enabled:hover {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host [data-vera-part="remove"][data-vera-tag-input-part]:disabled {
      opacity: .5;
      cursor: default;
    }
    :host [data-vera-part="remove"][data-vera-tag-input-part]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
    }
    :host [data-vera-part="remove"][data-vera-tag-input-part]::before {
      content: "×";
      content: "×" / "";
    }
    :host [data-vera-part="refusal"][data-vera-tag-input-part] {
      margin: .5em 0 0;
      color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    @media (forced-colors: active) {
      :host [data-vera-part="remove"][data-vera-tag-input-part]:focus-visible {
        outline-color: Highlight;
      }
      :host [data-vera-part="remove"][data-vera-tag-input-part]:disabled {
        opacity: 1;
        color: GrayText;
      }
    }
    :where(:host([hidden]:not([hidden="until-found"])), :host [data-vera-part="list"][hidden]:not([hidden="until-found"])) {
      display: none;
    }
    :host [data-vera-tag-input-part="tag"][hidden]:not([hidden="until-found"]),
    :host [data-vera-part="remove"][data-vera-tag-input-part][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-tag-input')) customElements.define('vera-tag-input', VeraTagInput);

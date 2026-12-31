/**
 * @vera-components/inline-edit 0.2.4
 *
 * <vera-inline-edit>: A text field of your own drawn as text until it is hovered or focused.
 * How it looks is `static styles`, here. What it does is @vera-components/inline-edit/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/inline-edit/behavior';

export class VeraInlineEdit extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host [data-vera-inline-edit] {
      box-sizing: border-box;
      min-block-size: 24px;
      min-inline-size: 3ch;
      max-inline-size: 100%;
      margin: 0;
      padding: .125em .375em;
      border: 1px solid transparent;
      border-block-end: 1px dotted var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: calc(var(--vera-radius,8px) * .5);
      background: transparent;
      color: inherit;
      font: inherit;
      field-sizing: content;
    }
    :host [data-vera-inline-edit]:hover {
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
    }
    :host [data-vera-inline-edit]:focus {
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host [data-vera-inline-edit]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 1px;
    }
    :host [data-vera-inline-edit][aria-busy="true"] {
      opacity: .6;
      cursor: progress;
    }
  `;
}

if (!customElements.get('vera-inline-edit')) customElements.define('vera-inline-edit', VeraInlineEdit);

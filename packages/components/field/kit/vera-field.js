/**
 * @vera-components/field 0.2.3
 *
 * <vera-field>: A form control of your own wired to its label, hint, character count and error messages, all your own markup, by the platform's validity.
 * How it looks is `static styles`, here. What it does is @vera-components/field/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/field/behavior';

export class VeraField extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: .375em;
    }
    :host > label {
      font-size: .875em;
      font-weight: 500;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host [data-vera-part="hint"],
    :host [data-vera-part="count"] {
      font-size: .8125em;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :host [data-vera-part="error"] {
      font-size: .8125em;
      color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-field')) customElements.define('vera-field', VeraField);

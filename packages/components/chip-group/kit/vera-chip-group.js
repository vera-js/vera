/**
 * @vera-components/chip-group 0.2.2
 *
 * <vera-chip-group>: Your own chips made one tab stop.
 * How it looks is `static styles`, here. What it does is @vera-components/chip-group/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/chip-group/behavior';

export class VeraChipGroup extends define({ ...options, register: false }, setup) {
  static styles = css`
    :where(:host(:is(:not([hidden]),[hidden="until-found"])), :host > :is(ul,ol):is(:not([hidden]),[hidden="until-found"])) {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    :host > :is(ul,ol) {
      margin: 0;
      padding: 0;
      list-style: none;
    }
  `;
}

if (!customElements.get('vera-chip-group')) customElements.define('vera-chip-group', VeraChipGroup);

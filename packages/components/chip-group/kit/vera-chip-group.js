/**
 * @vera-components/chip-group 0.2.5
 *
 * <vera-chip-group>: Your own chips made one tab stop.
 * How it looks is `static styles`, here. What it does is @vera-components/chip-group/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/chip-group/behavior';

export class VeraChipGroup extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host,
    :host > :is(ul,ol) {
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
    :host([hidden]:not([hidden="until-found"])),
    :host > :is(ul,ol)[hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-chip-group')) customElements.define('vera-chip-group', VeraChipGroup);

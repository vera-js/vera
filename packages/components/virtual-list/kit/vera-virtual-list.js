/**
 * @vera-components/virtual-list 0.2.1
 *
 * <vera-virtual-list>: A long list that renders only the rows near what is seen.
 * How it looks is `static styles`, here. What it does is @vera-components/virtual-list/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/virtual-list/behavior';

export class VeraVirtualList extends define({ ...options, register: false }, setup) {
  static styles = css`
    :where(:host) {
      display: block;
      overflow: auto;
      overflow-anchor: none;
      position: relative;
    }
    :host > [data-vera-virtual-rows] {
      position: relative;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    :where(:host > [data-vera-virtual-rows])::before,
    :where(:host > [data-vera-virtual-rows])::after {
      content: "";
      display: block;
      block-size: var(--_vera-virtual-before);
    }
    :host > [data-vera-virtual-rows]::after {
      block-size: var(--_vera-virtual-after);
    }
    :host > [data-vera-virtual-rows] > [data-vera-kept] {
      position: absolute;
      inset-inline: 0;
      inset-block-start: var(--_vera-virtual-at);
    }
    :where(:host([data-vera-virtual-axis="across"]) > [data-vera-virtual-rows], :host([data-vera-virtual-axis="grid"]) > [data-vera-virtual-rows])::before,
    :where(:host([data-vera-virtual-axis="across"]) > [data-vera-virtual-rows], :host([data-vera-virtual-axis="grid"]) > [data-vera-virtual-rows])::after {
      content: none;
    }
    :where(:host([data-vera-virtual-axis="across"]) > [data-vera-virtual-rows]:is(:not([hidden]),[hidden="until-found"])) {
      display: flex;
    }
    :host([data-vera-virtual-axis="across"]) > [data-vera-virtual-rows] > * {
      flex: none;
    }
    :host([data-vera-virtual-axis="across"]) > [data-vera-virtual-rows] > [data-vera-kept] {
      inset-inline: auto;
      inset-block: 0;
      inset-inline-start: var(--_vera-virtual-at);
    }
    :where(:host([data-vera-virtual-axis="grid"]) > [data-vera-virtual-rows]:is(:not([hidden]),[hidden="until-found"])) {
      display: grid;
      grid-template-columns: repeat(var(--_vera-virtual-columns,1),minmax(0,1fr));
    }
    :where(:host([hidden]:not([hidden="until-found"]))) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-virtual-list')) customElements.define('vera-virtual-list', VeraVirtualList);

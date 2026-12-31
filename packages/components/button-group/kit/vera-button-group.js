/**
 * @vera-components/button-group 0.2.1
 *
 * <vera-button-group>: Buttons that belong together.
 * How it looks is `static styles`, here. What it does is @vera-components/button-group/behavior, and what stands in it is the page's own.
 * The same as a mark on an element of the page's: the package's own import.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { setup } from '@vera-components/button-group/behavior';

const options = { tag: 'vera-button-group', attributes: ['orientation', 'toggles'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraButtonGroup extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      display: inline-flex;
      align-items: stretch;
      isolation: isolate;
    }
    :host([orientation="vertical"]) {
      flex-direction: column;
    }
    :host > *:is(button, a, [role="button"]),
    :host > * > :is(button, a, [role="button"]) {
      position: relative;
    }
    :host(:not([orientation="vertical"])) > :where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"])))):is(button, a, [role="button"]),
    :host(:not([orientation="vertical"])) > :where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"])))) > :is(button, a, [role="button"]) {
      border-start-start-radius: 0;
      --_vera-group-start-start: 0;
      border-end-start-radius: 0;
      --_vera-group-end-start: 0;
      margin-inline-start: -1px;
      --_vera-group-before: -1px;
    }
    :host(:not([orientation="vertical"])) > :where(:nth-last-child(n+2 of :not([hidden]:not([hidden="until-found"])))):is(button, a, [role="button"]),
    :host(:not([orientation="vertical"])) > :where(:nth-last-child(n+2 of :not([hidden]:not([hidden="until-found"])))) > :is(button, a, [role="button"]) {
      border-start-end-radius: 0;
      --_vera-group-start-end: 0;
      border-end-end-radius: 0;
      --_vera-group-end-end: 0;
    }
    :host([orientation="vertical"]) > :where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"])))):is(button, a, [role="button"]),
    :host([orientation="vertical"]) > :where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"])))) > :is(button, a, [role="button"]) {
      border-start-start-radius: 0;
      --_vera-group-start-start: 0;
      border-start-end-radius: 0;
      --_vera-group-start-end: 0;
      margin-block-start: -1px;
      --_vera-group-above: -1px;
    }
    :host([orientation="vertical"]) > :where(:nth-last-child(n+2 of :not([hidden]:not([hidden="until-found"])))):is(button, a, [role="button"]),
    :host([orientation="vertical"]) > :where(:nth-last-child(n+2 of :not([hidden]:not([hidden="until-found"])))) > :is(button, a, [role="button"]) {
      border-end-start-radius: 0;
      --_vera-group-end-start: 0;
      border-end-end-radius: 0;
      --_vera-group-end-end: 0;
    }
    :host > *:is(button, a, [role="button"]):hover,
    :host > * > :is(button, a, [role="button"]):hover {
      z-index: 1;
    }
    :host > *:is(button, a, [role="button"])[aria-pressed="true"],
    :host > * > :is(button, a, [role="button"])[aria-pressed="true"] {
      z-index: 2;
    }
    :host > *:is(button, a, [role="button"]):focus-visible,
    :host > * > :is(button, a, [role="button"]):focus-visible {
      z-index: 3;
    }
    :host > *:is(button, a, [role="button"])[aria-pressed="true"]:not([data-vera-button]),
    :host > * > :is(button, a, [role="button"])[aria-pressed="true"]:not([data-vera-button]) {
      background: light-dark(color-mix(in srgb,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) 8%,transparent),color-mix(in srgb,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) 14%,transparent));
      box-shadow: inset 0 0 0 1px var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    @media (forced-colors: active) {
      :host > *:is(button, a, [role="button"])[aria-pressed="true"]:not([data-vera-button]):not(:focus-visible),
      :host > * > :is(button, a, [role="button"])[aria-pressed="true"]:not([data-vera-button]):not(:focus-visible) {
        outline: 2px solid Highlight;
        outline-offset: -2px;
      }
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-button-group')) customElements.define('vera-button-group', VeraButtonGroup);

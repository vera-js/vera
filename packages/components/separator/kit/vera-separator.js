/**
 * @vera-components/separator 0.2.4
 *
 * <vera-separator>: A line between things on the markup you write.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-separator', attributes: ['orientation'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraSeparator extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host(:empty:not([orientation="vertical"])) {
      display: block;
    }
    :host(:empty:not([orientation="vertical"])) {
      box-sizing: border-box;
      block-size: 0;
      margin: 1em 0;
      border: 0;
      border-block-start: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      color: inherit;
    }
    :host([orientation="vertical"]) {
      display: inline-block;
      align-self: stretch;
      box-sizing: border-box;
      inline-size: 0;
      min-block-size: 1lh;
      margin: 0 .5em;
      vertical-align: middle;
      border: 0;
      border-inline-start: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
    }
    :host(:not(:empty, [orientation="vertical"])) {
      display: flex;
      align-items: center;
      gap: .75em;
      margin: 1em 0;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .875em;
    }
    :host(:not(:empty, [orientation="vertical"]))::before,
    :host(:not(:empty, [orientation="vertical"]))::after {
      content: "";
      flex: 1 1 1em;
      min-inline-size: 1em;
      border-block-start: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-separator')) customElements.define('vera-separator', VeraSeparator);

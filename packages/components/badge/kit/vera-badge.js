/**
 * @vera-components/badge 0.2.5
 *
 * <vera-badge>: A small label on the markup you write.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-badge', attributes: ['variant', 'appearance'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraBadge extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      --_vera-badge-tone: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      display: inline-flex;
      align-items: center;
      gap: .25em;
      box-sizing: border-box;
      min-block-size: 1.667em;
      padding: 0 .5em;
      border: 1px solid transparent;
      border-radius: 999px;
      font-size: .75em;
      font-weight: 500;
      line-height: 1.334;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      vertical-align: middle;
      color: var(--vera-badge-color,var(--_vera-badge-tone));
      background: color-mix(in srgb,var(--vera-badge-color,var(--_vera-badge-tone)) 7%,transparent);
    }
    :host([variant="accent"]) {
      --_vera-badge-tone: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host([variant="success"]) {
      --_vera-badge-tone: var(--vera-success,light-dark(#1a7f37,#4ac26b));
    }
    :host([variant="warning"]) {
      --_vera-badge-tone: var(--vera-warning,light-dark(#8a5a00,#e3b341));
    }
    :host([variant="danger"]) {
      --_vera-badge-tone: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host([appearance="filled"]) {
      color: var(--vera-accent-fg,light-dark(#fff,#0c0c10));
      background: var(--vera-badge-color,var(--_vera-badge-tone));
    }
    :host([appearance="outlined"]) {
      border-color: var(--vera-badge-color,var(--_vera-badge-tone));
      background: none;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-badge')) customElements.define('vera-badge', VeraBadge);

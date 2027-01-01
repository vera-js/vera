/**
 * @vera-components/code 0.2.3
 *
 * <vera-code>: Code in the markup you write.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-code', attributes: [], foreignNodes: 'preserve', ownsChildren: true };

export class VeraCode extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: contents;
    }
    :host :is(code, samp):not(pre *),
    :host pre {
      font-family: ui-monospace, Menlo, Consolas, "Courier New", monospace;
      font-size: .875em;
      font-size: round(.875em,1px);
    }
    :host :is(code, samp):not(pre *) {
      padding: .125em .3em;
      border: 1px solid transparent;
      border-radius: calc(var(--vera-radius,8px) * .5);
      background: color-mix(in srgb,var(--vera-fg,light-dark(#0f0f14,#f2f2f5)) 8%,transparent);
      white-space: break-spaces;
      overflow-wrap: anywhere;
    }
    :host pre {
      box-sizing: border-box;
      margin: 1em 0;
      padding: 1em;
      border: 1px solid transparent;
      border-radius: var(--vera-radius,8px);
      background: color-mix(in srgb,var(--vera-fg,light-dark(#0f0f14,#f2f2f5)) 8%,transparent);
      overflow-x: auto;
      white-space: pre;
      tab-size: 2;
      line-height: 1.5;
    }
    :host pre code {
      font-size: 1em;
      padding: 0;
      border: 0;
      background: none;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-code')) customElements.define('vera-code', VeraCode);

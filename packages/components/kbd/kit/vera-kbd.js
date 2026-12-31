/**
 * @vera-components/kbd 0.2.2
 *
 * <vera-kbd>: Shows a keyboard shortcut in the reader's platform's spelling.
 * How it looks is `static styles`, here. What it does is @vera-components/kbd/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/kbd/behavior';

export class VeraKbd extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/renderer', '@verajs/styles'];

  static styles = css`
    :host [data-vera-part="combo"][data-vera-kbd] {
      font-family: inherit;
      font-size: 1em;
      white-space: nowrap;
    }
    :host [data-vera-part="key"][data-vera-kbd] {
      display: inline;
      padding: .05em .4em;
      font-family: inherit;
      font-size: .85em;
      color: inherit;
      border-style: solid;
      border-width: max(.0625em,1px);
      border-block-end-width: max(.125em,2px);
      border-color: var(--vera-border,color-mix(in srgb,currentColor 30%,transparent));
      border-radius: calc(var(--vera-radius,8px) * .35);
      background: color-mix(in srgb,currentColor 6%,transparent);
    }
    :host [data-vera-part="combo"][data-vera-kbd] [data-vera-part="key"][data-vera-kbd] {
      margin-inline: .1em;
    }
    :host [data-vera-part="key"][data-vera-kbd][data-vera-word]::before {
      content: "" / attr(data-vera-word) " ";
    }
  `;
}

if (!customElements.get('vera-kbd')) customElements.define('vera-kbd', VeraKbd);

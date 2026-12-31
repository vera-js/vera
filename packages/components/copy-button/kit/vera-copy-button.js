/**
 * @vera-components/copy-button 0.2.2
 *
 * <vera-copy-button>: A button that copies a text or an element's text, says so once, and works where the clipboard is refused.
 * How it looks is `static styles`, here. What it does is @vera-components/copy-button/behavior, and what stands in it is the page's own.
 * The same as a mark on an element of the page's: the package's own import.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { setup } from '@vera-components/copy-button/behavior';

const options = { tag: 'vera-copy-button', attributes: ['text', 'from', 'copied-label', 'failed-label'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraCopyButton extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      display: contents;
    }
    :host > button[data-copied] {
      position: relative;
      -webkit-text-fill-color: transparent;
    }
    :host > button[data-copied] > :where(*) {
      opacity: 0;
    }
    :host > button[data-copied]::after {
      position: absolute;
      inset: 0;
      margin: auto;
      content: "";
      box-sizing: border-box;
      inline-size: .4em;
      block-size: .75em;
      border: solid var(--vera-success,light-dark(#1a7f37,#4ac26b));
      border-width: 0 .14em .14em 0;
      rotate: 45deg;
    }
    :host > button[data-copied][data-copied="false"]::after {
      content: "!";
      content: "!" / "";
      inline-size: auto;
      block-size: auto;
      display: grid;
      place-items: center;
      border: 0;
      rotate: none;
      -webkit-text-fill-color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    @media (forced-colors: active) {
      :host > button[data-copied] {
        forced-color-adjust: none;
      }
      :host > button[data-copied]::after {
        border-color: currentColor;
        -webkit-text-fill-color: currentColor;
      }
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-copy-button')) customElements.define('vera-copy-button', VeraCopyButton);

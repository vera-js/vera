/**
 * @vera-components/image 0.2.0
 *
 * <vera-image>: A placeholder behind and a fallback over the image you write, with no element and nothing per image.
 * How it looks is `static styles`, here. What it does is @vera-components/image/behavior, and what stands in it is the page's own.
 * The same as a mark on an element of the page's: the package's own import.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { setup } from '@vera-components/image/behavior';

const options = { tag: 'vera-image', attributes: [], foreignNodes: 'preserve', ownsChildren: true };

export class VeraImage extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      position: relative;
      display: inline-block;
      max-inline-size: 100%;
      vertical-align: middle;
    }
    :host(:not([data-vera-image="loaded"])) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028)) var(--vera-image-placeholder,none) center/cover no-repeat;
    }
    :host img {
      display: block;
      max-inline-size: 100%;
      block-size: auto;
    }
    :host([data-vera-image="failed"]:has([data-vera-part="fallback"])) img:not([data-vera-part="fallback"] img) {
      opacity: 0;
    }
    :host [data-vera-part="fallback"] {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      padding: .5em;
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      text-align: center;
    }
    :host([hidden]:not([hidden="until-found"])),
    :host img[hidden]:not([hidden="until-found"]),
    :host [data-vera-part="fallback"][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-image')) customElements.define('vera-image', VeraImage);

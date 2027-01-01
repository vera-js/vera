/**
 * @vera-components/skeleton 0.2.3
 *
 * <vera-skeleton>: A placeholder the shape of what is loading, on the markup you write.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-skeleton', attributes: ['shape'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraSkeleton extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: block;
      box-sizing: border-box;
      min-block-size: 1em;
      border-radius: calc(var(--vera-radius,8px) * .5);
      background: var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      color: transparent;
      user-select: none;
      pointer-events: none;
    }
    :host([shape="text"]) {
      display: inline-block;
      block-size: .8em;
      min-block-size: 0;
      inline-size: var(--vera-skeleton-width,10em);
      max-inline-size: 100%;
      vertical-align: -.05em;
    }
    :host([shape="circle"]) {
      inline-size: var(--vera-skeleton-size,2.5em);
      block-size: auto;
      aspect-ratio: 1;
      border-radius: 50%;
    }
    :host > * {
      visibility: hidden;
    }
    @keyframes vera-skeleton-pulse {
      to {
        opacity: .45;
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      :host {
        animation: vera-skeleton-pulse .8s ease-in-out infinite alternate;
      }
    }
    @media (forced-colors: active) {
      :host {
        forced-color-adjust: none;
        background: GrayText;
      }
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-skeleton')) customElements.define('vera-skeleton', VeraSkeleton);

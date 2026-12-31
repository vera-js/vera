/**
 * @vera-components/carousel 0.2.4
 *
 * <vera-carousel>: Your own list of slides on native scroll snap, with your previous and next buttons.
 * How it looks is `static styles`, here. What it does is @vera-components/carousel/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/carousel/behavior';

export class VeraCarousel extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host [data-vera-part="pages"]) {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
    }
    :where(:host [data-vera-part="pages"] > [data-vera-part="page"]) {
      display: grid;
      place-items: center;
      box-sizing: border-box;
      min-inline-size: 24px;
      min-block-size: 24px;
      margin: 0;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
    }
    :where(:host [data-vera-part="pages"] > [data-vera-part="page"])::before {
      content: "";
      box-sizing: border-box;
      inline-size: 8px;
      block-size: 8px;
      border: 4px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: 4px;
    }
    :where(:host [data-vera-part="pages"] > [data-vera-part="page"][aria-current="true"])::before {
      inline-size: 20px;
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host [data-vera-part="pages"] > [data-vera-part="page"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
      border-radius: 4px;
    }
    @media (forced-colors: active) {
      :where(:host [data-vera-part="pages"] > [data-vera-part="page"])::before {
        border-color: ButtonText;
      }
      :host [data-vera-part="pages"] > [data-vera-part="page"][aria-current="true"]::before {
        border-color: Highlight;
      }
    }
    :where(:host [data-vera-carousel-slides]) {
      display: flex;
      gap: var(--vera-carousel-gap,0px);
      margin: 0;
      padding: 0;
      list-style: none;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      overscroll-behavior-x: contain;
    }
    :host [data-vera-carousel-slides] > * {
      flex: none;
      box-sizing: border-box;
      inline-size: var(--vera-carousel-slide,100%);
      scroll-snap-align: start;
    }
    :where([data-vera-carousel-slides][hidden]:not([hidden="until-found"]), [data-vera-carousel-slides] > [hidden]:not([hidden="until-found"]), :host [data-vera-part="pages"][hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-carousel')) customElements.define('vera-carousel', VeraCarousel);

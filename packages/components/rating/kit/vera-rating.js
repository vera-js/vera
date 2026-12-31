/**
 * @vera-components/rating 0.2.4
 *
 * <vera-rating>: Shows a rating as stars beside the author's own words.
 * How it looks is `static styles`, here. What it does is @vera-components/rating/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/rating/behavior';

export class VeraRating extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/renderer', '@verajs/styles'];

  static styles = css`
    :host {
      display: inline-flex;
      align-items: center;
      gap: .4em;
    }
    :host [data-vera-rating-stars] {
      order: -1;
      flex: none;
      display: inline-flex;
      --_vera-rating-on: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      --_vera-rating-edge: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      --_vera-rating-off: var(--vera-surface,light-dark(#fff,#17171c));
    }
    :host [data-vera-rating-stars]:dir(rtl) {
      --_vera-rating-to: left;
    }
    :host [data-vera-rating-stars] > i {
      position: relative;
      inline-size: 1.2em;
      block-size: 1.2em;
      --_vera-rating-fill: 0%;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    :host [data-vera-rating-stars] > i[data-fill="1"] {
      --_vera-rating-fill: 10%;
    }
    :host [data-vera-rating-stars] > i[data-fill="2"] {
      --_vera-rating-fill: 20%;
    }
    :host [data-vera-rating-stars] > i[data-fill="3"] {
      --_vera-rating-fill: 30%;
    }
    :host [data-vera-rating-stars] > i[data-fill="4"] {
      --_vera-rating-fill: 40%;
    }
    :host [data-vera-rating-stars] > i[data-fill="5"] {
      --_vera-rating-fill: 50%;
    }
    :host [data-vera-rating-stars] > i[data-fill="6"] {
      --_vera-rating-fill: 60%;
    }
    :host [data-vera-rating-stars] > i[data-fill="7"] {
      --_vera-rating-fill: 70%;
    }
    :host [data-vera-rating-stars] > i[data-fill="8"] {
      --_vera-rating-fill: 80%;
    }
    :host [data-vera-rating-stars] > i[data-fill="9"] {
      --_vera-rating-fill: 90%;
    }
    :host [data-vera-rating-stars] > i[data-fill="10"] {
      --_vera-rating-fill: 100%;
    }
    :host [data-vera-rating-stars] > i::before,
    :host [data-vera-rating-stars] > i::after {
      content: "";
      position: absolute;
      inset: 6%;
      clip-path: var(--vera-rating-glyph,polygon(50% 2%,62% 37%,98% 38%,69% 60%,79% 95%,50% 74%,21% 95%,31% 60%,2% 38%,38% 37%));
      background: linear-gradient(to var(--_vera-rating-to,right),var(--_vera-rating-on) var(--_vera-rating-fill),var(--_vera-rating-edge) 0);
    }
    :host [data-vera-rating-stars] > i::after {
      scale: .7;
      background: linear-gradient(to var(--_vera-rating-to,right),var(--_vera-rating-on) calc((var(--_vera-rating-fill) - 15%)/.7),var(--_vera-rating-off) 0);
    }
    @media (forced-colors: active) {
      :host [data-vera-rating-stars] {
        forced-color-adjust: none;
        --_vera-rating-on: Highlight;
        --_vera-rating-edge: CanvasText;
        --_vera-rating-off: Canvas;
      }
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-rating')) customElements.define('vera-rating', VeraRating);

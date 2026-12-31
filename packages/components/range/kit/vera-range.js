/**
 * @vera-components/range 0.2.3
 *
 * <vera-range>: The author's own <input type="range">, read in place.
 * How it looks is `static styles`, here. What it does is @vera-components/range/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/range/behavior';

export class VeraRange extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host input[data-vera-range]) {
      --_vera-range-tone: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      --_vera-range-track: var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      --_vera-range-edge: var(--vera-border-control,light-dark(#8a8a96,#686874));
      --_vera-range-face: var(--vera-surface,light-dark(#fff,#17171c));
      --_vera-range-scale: 1.25em;
      --_vera-range-toward: to right;
      appearance: none;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      box-sizing: border-box;
      font: inherit;
      inline-size: 100%;
      block-size: max(24px,var(--vera-range-size,var(--_vera-range-scale)));
      margin: 0;
      padding: 0;
      border: 0;
      vertical-align: middle;
      background: linear-gradient(var(--_vera-range-toward),var(--_vera-range-ticks,transparent 0,transparent 0)) 50%/100% 60% no-repeat;
    }
    :host input[data-vera-range][data-vera-range="sm"] {
      --_vera-range-scale: 1em;
    }
    :host input[data-vera-range][data-vera-range="lg"] {
      --_vera-range-scale: 1.5em;
    }
    :where(:host input[data-vera-range][data-vera-variant="neutral"]) {
      --_vera-range-tone: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host input[data-vera-range]:dir(rtl) {
      --_vera-range-toward: to left;
    }
    :host input[data-vera-range][data-vera-orientation="vertical"] {
      --_vera-range-toward: to top;
      writing-mode: vertical-lr;
      direction: rtl;
      inline-size: 10em;
      background-size: 60% 100%;
    }
    :host input[data-vera-range]::-webkit-slider-runnable-track {
      box-sizing: border-box;
      inline-size: 100%;
      block-size: calc(var(--vera-range-size,var(--_vera-range-scale))*.3);
      border: 0;
      border-radius: 999px;
      box-shadow: inset 0 0 0 1px var(--_vera-range-edge);
      background: linear-gradient(var(--_vera-range-toward),var(--_vera-range-track) calc(var(--vera-range-size,var(--_vera-range-scale))/2 + var(--_vera-range-from,-1)*(100% - var(--vera-range-size,var(--_vera-range-scale)))),var(--_vera-range-tone) 0 calc(var(--vera-range-size,var(--_vera-range-scale))/2 + var(--_vera-range-to,0)*(100% - var(--vera-range-size,var(--_vera-range-scale)))),var(--_vera-range-track) 0);
    }
    :host input[data-vera-range]::-moz-range-track {
      box-sizing: border-box;
      inline-size: 100%;
      block-size: calc(var(--vera-range-size,var(--_vera-range-scale))*.3);
      border: 0;
      border-radius: 999px;
      box-shadow: inset 0 0 0 1px var(--_vera-range-edge);
      background: linear-gradient(var(--_vera-range-toward),var(--_vera-range-track) calc(var(--vera-range-size,var(--_vera-range-scale))/2 + var(--_vera-range-from,-1)*(100% - var(--vera-range-size,var(--_vera-range-scale)))),var(--_vera-range-tone) 0 calc(var(--vera-range-size,var(--_vera-range-scale))/2 + var(--_vera-range-to,0)*(100% - var(--vera-range-size,var(--_vera-range-scale)))),var(--_vera-range-track) 0);
    }
    :host input[data-vera-range]::-webkit-slider-thumb {
      appearance: none;
      box-sizing: border-box;
      inline-size: var(--vera-range-size,var(--_vera-range-scale));
      block-size: var(--vera-range-size,var(--_vera-range-scale));
      border: 2px solid var(--_vera-range-tone);
      border-radius: 50%;
      background: var(--_vera-range-face);
      margin-block-start: calc(var(--vera-range-size,var(--_vera-range-scale))*-.35);
    }
    :host input[data-vera-range]::-moz-range-thumb {
      appearance: none;
      box-sizing: border-box;
      inline-size: var(--vera-range-size,var(--_vera-range-scale));
      block-size: var(--vera-range-size,var(--_vera-range-scale));
      border: 2px solid var(--_vera-range-tone);
      border-radius: 50%;
      background: var(--_vera-range-face);
    }
    :where(:host input[data-vera-range]:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
      border-radius: 4px;
    }
    :host input[data-vera-range]:disabled {
      opacity: .5;
    }
    @supports (anchor-name: --a) {
      :host input[data-vera-range][data-vera-range-end="low"] {
        anchor-name: --_vera-range;
      }
      :host input[data-vera-range][data-vera-range-end="high"] {
        position: absolute;
        position-anchor: --_vera-range;
        top: anchor(top);
        left: anchor(left);
        width: anchor-size(width);
        height: anchor-size(height);
        clip-path: inset(-9em -9em -9em calc(var(--vera-range-size,var(--_vera-range-scale))/2 + var(--_vera-range-cut,.5)*(100% - var(--vera-range-size,var(--_vera-range-scale)))));
      }
      :host input[data-vera-range][data-vera-range-end="high"]:dir(rtl) {
        clip-path: inset(-9em calc(var(--vera-range-size,var(--_vera-range-scale))/2 + var(--_vera-range-cut,.5)*(100% - var(--vera-range-size,var(--_vera-range-scale)))) -9em -9em);
      }
      :host input[data-vera-range][data-vera-range-end="high"][data-vera-orientation="vertical"] {
        clip-path: inset(-9em -9em calc(var(--vera-range-size,var(--_vera-range-scale))/2 + var(--_vera-range-cut,.5)*(100% - var(--vera-range-size,var(--_vera-range-scale)))) -9em);
      }
      :host input[data-vera-range][data-vera-range-end="low"]:disabled {
        clip-path: inset(-9em calc(100% - (var(--vera-range-size,var(--_vera-range-scale))/2 + var(--_vera-range-cut,.5)*(100% - var(--vera-range-size,var(--_vera-range-scale))))) -9em -9em);
      }
      :host input[data-vera-range][data-vera-range-end="low"]:disabled:dir(rtl) {
        clip-path: inset(-9em -9em -9em calc(100% - (var(--vera-range-size,var(--_vera-range-scale))/2 + var(--_vera-range-cut,.5)*(100% - var(--vera-range-size,var(--_vera-range-scale))))));
      }
      :host input[data-vera-range][data-vera-range-end="low"]:disabled[data-vera-orientation="vertical"] {
        clip-path: inset(calc(100% - (var(--vera-range-size,var(--_vera-range-scale))/2 + var(--_vera-range-cut,.5)*(100% - var(--vera-range-size,var(--_vera-range-scale))))) -9em -9em -9em);
      }
      :where(:host input[data-vera-range][data-vera-range-end]:focus-visible) {
        outline: none;
      }
      :host input[data-vera-range][data-vera-range-end]:focus-visible::-webkit-slider-thumb {
        outline: 2px solid var(--_vera-range-ring,var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)))));
        outline-offset: 2px;
      }
      :host input[data-vera-range][data-vera-range-end]:focus-visible::-moz-range-thumb {
        outline: 2px solid var(--_vera-range-ring,var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)))));
        outline-offset: 2px;
      }
    }
    :host [data-vera-part="value"][data-vera-range] {
      font-variant-numeric: tabular-nums;
    }
    @media (forced-colors: active) {
      :where(:host input[data-vera-range]) {
        forced-color-adjust: none;
        --_vera-range-tone: Highlight;
        --_vera-range-track: Canvas;
        --_vera-range-edge: CanvasText;
        --_vera-range-face: ButtonFace;
        --_vera-range-ring: Highlight;
        outline-color: Highlight;
      }
      :host input[data-vera-range]:disabled {
        opacity: 1;
        --_vera-range-tone: GrayText;
        --_vera-range-edge: GrayText;
      }
    }
    @supports (anchor-name: --a) {
      :host([data-vera-range-pair]) {
        display: block;
        position: relative;
        anchor-scope: --_vera-range;
      }
      :host([data-vera-range-pair]:is([orientation="vertical"],[data-vera-orientation="vertical"])) {
        display: inline-block;
      }
    }
    @supports (anchor-name: --a) {
      :host input[data-vera-range][data-vera-range-end="high"]:focus-visible {
        --_vera-range-cut: calc((var(--_vera-range-from) + var(--_vera-range-to))/2) !important;
      }
    }
    :host([data-vera-range-pair][hidden]:not([hidden="until-found"])),
    :host([data-vera-range-pair]:is([orientation="vertical"],[data-vera-orientation="vertical"])[hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-range')) customElements.define('vera-range', VeraRange);

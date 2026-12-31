/**
 * @vera-components/progress 0.2.4
 *
 * <vera-progress>: The author's own <progress>, drawn as a bar or a ring by variant and scale.
 * How it looks is `static styles`, here. What it does is @vera-components/progress/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/progress/behavior';

export class VeraProgress extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host progress[data-vera-progress]) {
      --_vera-progress-tone: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      --_vera-progress-gap: var(--vera-surface,light-dark(#fff,#17171c));
      --_vera-progress-track: var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      --_vera-progress-fill: linear-gradient(var(--_vera-progress-tone),var(--_vera-progress-tone));
      --_vera-progress-notch: linear-gradient(transparent,transparent);
      --_vera-progress-scale: .5em;
      appearance: none;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      box-sizing: border-box;
      inline-size: 100%;
      block-size: var(--vera-progress-size,var(--_vera-progress-scale));
      margin: 0;
      border: 0;
      vertical-align: middle;
      overflow: hidden;
      border-radius: 999px;
      background: linear-gradient(color-mix(in oklab,var(--_vera-progress-tone) 30%,var(--_vera-progress-track)),color-mix(in oklab,var(--_vera-progress-tone) 30%,var(--_vera-progress-track))) 0 0/calc(var(--_vera-progress-buffer,0)*100%) 100% no-repeat, var(--_vera-progress-track);
      box-shadow: inset 0 0 0 1px var(--vera-border-control,light-dark(#8a8a96,#686874));
    }
    :where(:host progress[data-vera-progress]:dir(rtl):not(:indeterminate,[data-vera-shape="circle"])) {
      background-position: 100% 0;
    }
    :where(:host progress[data-vera-progress][data-vera-progress="sm"]) {
      --_vera-progress-scale: .25em;
    }
    :where(:host progress[data-vera-progress][data-vera-progress="lg"]) {
      --_vera-progress-scale: .875em;
    }
    :where(:host progress[data-vera-progress][data-vera-variant="neutral"]) {
      --_vera-progress-tone: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:host progress[data-vera-progress][data-vera-variant="danger"]) {
      --_vera-progress-tone: var(--vera-danger,light-dark(#c4321c,#ff7a66));
      --_vera-progress-fill: repeating-linear-gradient(135deg,var(--_vera-progress-tone) 0 .4em,var(--_vera-progress-gap) .4em .55em);
      --_vera-progress-notch: repeating-conic-gradient(var(--_vera-progress-gap) 0 5deg,transparent 0 24deg);
    }
    :host progress[data-vera-progress]::-webkit-progress-bar {
      background: transparent;
    }
    :host progress[data-vera-progress]::-webkit-progress-value {
      background: var(--_vera-progress-fill);
      border-radius: inherit;
    }
    :host progress[data-vera-progress]::-moz-progress-bar {
      background: var(--_vera-progress-fill);
      border-radius: inherit;
    }
    :where(:host progress[data-vera-progress]:indeterminate) {
      background: var(--_vera-progress-fill) 50% 0/40% 100% no-repeat var(--_vera-progress-track);
      animation: vera-progress-slide 1.6s linear infinite, var(--_vera-progress-heard,none);
    }
    :where(:host progress[data-vera-progress]:indeterminate:dir(rtl)) {
      animation-direction: reverse;
    }
    :host progress[data-vera-progress]:indeterminate::-webkit-progress-bar {
      background: transparent;
    }
    :host progress[data-vera-progress]:indeterminate::-webkit-progress-value {
      background: transparent;
      border-radius: inherit;
    }
    :host progress[data-vera-progress]:indeterminate::-moz-progress-bar {
      background: transparent;
      border-radius: inherit;
    }
    :where(:host progress[data-vera-progress][data-vera-shape="circle"]) {
      --_vera-progress-scale: 2.5em;
      inline-size: var(--vera-progress-size,var(--_vera-progress-scale));
      border-radius: 50%;
      box-shadow: none;
      background: var(--_vera-progress-notch), conic-gradient(var(--_vera-progress-tone) calc(var(--_vera-progress-at,0)*1turn),var(--_vera-progress-track) 0);
      mask: radial-gradient(farthest-side,transparent calc(75% - .5px),Canvas 75%);
    }
    :host progress[data-vera-progress][data-vera-shape="circle"][data-vera-progress="sm"] {
      --_vera-progress-scale: 1.5em;
    }
    :host progress[data-vera-progress][data-vera-shape="circle"][data-vera-progress="lg"] {
      --_vera-progress-scale: 4em;
    }
    :host progress[data-vera-progress][data-vera-shape="circle"]::-webkit-progress-bar {
      background: transparent;
    }
    :host progress[data-vera-progress][data-vera-shape="circle"]::-webkit-progress-value {
      background: transparent;
      border-radius: inherit;
    }
    :host progress[data-vera-progress][data-vera-shape="circle"]::-moz-progress-bar {
      background: transparent;
      border-radius: inherit;
    }
    :where(:host progress[data-vera-progress][data-vera-shape="circle"]:indeterminate) {
      background: var(--_vera-progress-notch), conic-gradient(var(--_vera-progress-tone) 90deg,var(--_vera-progress-track) 0);
      animation: vera-progress-turn 1s linear infinite, var(--_vera-progress-heard,none);
    }
    @keyframes vera-progress-slide {
      from {
        background-position: -66.67% 0;
      }
      to {
        background-position: 166.67% 0;
      }
    }
    @keyframes vera-progress-turn {
      to {
        transform: rotate(1turn);
      }
    }
    @keyframes vera-progress-pulse {
      50% {
        opacity: .35;
      }
    }
    :host [data-vera-part="value"][data-vera-progress] {
      font-variant-numeric: tabular-nums;
    }
    @media (prefers-reduced-motion: reduce) {
      :where(:host progress[data-vera-progress]:indeterminate) {
        animation: vera-progress-pulse 2s ease-in-out infinite, var(--_vera-progress-heard,none);
      }
      :host progress[data-vera-progress][data-vera-shape="circle"]:indeterminate {
        background: var(--_vera-progress-notch), repeating-conic-gradient(var(--_vera-progress-tone) 0 60deg,var(--_vera-progress-track) 0 120deg);
      }
    }
    @media (forced-colors: active) {
      :where(:host progress[data-vera-progress]) {
        forced-color-adjust: none;
        --_vera-progress-tone: Highlight;
        --_vera-progress-gap: Canvas;
        --_vera-progress-track: Canvas;
        box-shadow: inset 0 0 0 1px CanvasText;
      }
      :host progress[data-vera-progress][data-vera-shape="circle"] {
        --_vera-progress-track: GrayText;
        box-shadow: none;
      }
    }
  `;
}

if (!customElements.get('vera-progress')) customElements.define('vera-progress', VeraProgress);

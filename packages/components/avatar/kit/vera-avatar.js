/**
 * @vera-components/avatar 0.2.2
 *
 * <vera-avatar>: Wraps the author's own <img> and shows initials when the image is missing or fails to load, with a color from the name.
 * How it looks is `static styles`, here. What it does is @vera-components/avatar/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/avatar/behavior';

export class VeraAvatar extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/renderer', '@verajs/styles'];

  static styles = css`
    :host {
      display: inline-block;
      position: relative;
      flex: none;
      vertical-align: middle;
      inline-size: var(--_vera-avatar-size);
      block-size: var(--_vera-avatar-size);
      --_vera-avatar-size: var(--vera-avatar-size,2.5em);
      --_vera-avatar-radius: var(--vera-avatar-radius,50%);
    }
    :host([scale="sm"]) {
      --_vera-avatar-size: calc(var(--vera-avatar-size,2.5em)*.8);
    }
    :host([scale="lg"]) {
      --_vera-avatar-size: calc(var(--vera-avatar-size,2.5em)*1.4);
    }
    :host([shape="circle"]) {
      --_vera-avatar-radius: 50%;
    }
    :host([shape="rounded"]) {
      --_vera-avatar-radius: var(--vera-radius,8px);
    }
    :host([shape="square"]) {
      --_vera-avatar-radius: 0;
    }
    :where(:host img[data-vera-avatar]) {
      display: block;
      box-sizing: border-box;
      inline-size: var(--_vera-avatar-size);
      block-size: var(--_vera-avatar-size);
      max-inline-size: none;
      aspect-ratio: 1;
      object-fit: cover;
      overflow: hidden;
      border-radius: var(--_vera-avatar-radius);
    }
    :where(:host img[data-vera-avatar="loading"]) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host img[data-vera-avatar="failed"] {
      opacity: 0;
    }
    :where(:host [data-vera-avatar-fallback]) {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      box-sizing: border-box;
      overflow: hidden;
      pointer-events: none;
      border-radius: var(--_vera-avatar-radius);
      font-size: calc(var(--_vera-avatar-size)*.4);
      font-weight: 600;
      line-height: 1;
      white-space: nowrap;
      text-transform: uppercase;
      -webkit-user-select: none;
      user-select: none;
      background: var(--vera-avatar-bg,var(--vera-hover,light-dark(#f2f2f6,#202028)));
      color: var(--vera-avatar-fg,var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa)));
    }
    :where(:host [data-vera-avatar-fallback]:not([data-vera-avatar-fallback=""])) {
      background: var(--vera-avatar-bg,light-dark(oklch(.92 .05 var(--_vera-avatar-hue)),oklch(.33 .06 var(--_vera-avatar-hue))));
      color: var(--vera-avatar-fg,light-dark(oklch(.38 .09 var(--_vera-avatar-hue)),oklch(.9 .05 var(--_vera-avatar-hue))));
    }
    :host [data-vera-avatar-fallback="0"] {
      --_vera-avatar-hue: 0;
    }
    :host [data-vera-avatar-fallback="1"] {
      --_vera-avatar-hue: 30;
    }
    :host [data-vera-avatar-fallback="2"] {
      --_vera-avatar-hue: 60;
    }
    :host [data-vera-avatar-fallback="3"] {
      --_vera-avatar-hue: 90;
    }
    :host [data-vera-avatar-fallback="4"] {
      --_vera-avatar-hue: 120;
    }
    :host [data-vera-avatar-fallback="5"] {
      --_vera-avatar-hue: 150;
    }
    :host [data-vera-avatar-fallback="6"] {
      --_vera-avatar-hue: 180;
    }
    :host [data-vera-avatar-fallback="7"] {
      --_vera-avatar-hue: 210;
    }
    :host [data-vera-avatar-fallback="8"] {
      --_vera-avatar-hue: 240;
    }
    :host [data-vera-avatar-fallback="9"] {
      --_vera-avatar-hue: 270;
    }
    :host [data-vera-avatar-fallback="10"] {
      --_vera-avatar-hue: 300;
    }
    :host [data-vera-avatar-fallback="11"] {
      --_vera-avatar-hue: 330;
    }
    :host [data-vera-avatar-fallback] > svg {
      inline-size: 1.5em;
      block-size: 1.5em;
    }
    :where(:host > [data-vera-part="status"]) {
      position: absolute;
      z-index: 1;
      inset-block-end: 0;
      inset-inline-end: 0;
      box-sizing: border-box;
      inline-size: max(10px,calc(var(--_vera-avatar-size)*.28));
      block-size: max(10px,calc(var(--_vera-avatar-size)*.28));
      border-radius: 50%;
      overflow: hidden;
      white-space: nowrap;
      text-indent: 200%;
      --_vera-avatar-hole: var(--vera-surface,light-dark(#fff,#17171c));
      --_vera-avatar-dot: var(--vera-avatar-status,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      background: var(--_vera-avatar-dot);
      box-shadow: 0 0 0 2px var(--_vera-avatar-hole);
    }
    :host > [data-vera-part="status"][data-status="away"] {
      background: radial-gradient(circle at 25% 25%,var(--_vera-avatar-hole) 50%,transparent 52%), var(--_vera-avatar-dot);
    }
    :where(:host > [data-vera-part="status"][data-status="busy"]) {
      --_vera-avatar-dot: var(--vera-avatar-status,var(--vera-danger,light-dark(#c4321c,#ff7a66)));
      background: linear-gradient(var(--_vera-avatar-hole),var(--_vera-avatar-hole)) center/60% 22% no-repeat, var(--_vera-avatar-dot);
    }
    :where(:host > [data-vera-part="status"][data-status="offline"]) {
      --_vera-avatar-dot: var(--vera-avatar-status,var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa)));
      background: var(--_vera-avatar-hole);
      border: 2px solid var(--_vera-avatar-dot);
    }
    @media (forced-colors: active) {
      :where(:host [data-vera-avatar-fallback]) {
        border: 1px solid CanvasText;
      }
      :where(:host > [data-vera-part="status"]) {
        forced-color-adjust: none;
        --_vera-avatar-hole: Canvas;
        --_vera-avatar-dot: CanvasText;
      }
    }
    :host([hidden]:not([hidden="until-found"])),
    :host img[data-vera-avatar][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-avatar')) customElements.define('vera-avatar', VeraAvatar);

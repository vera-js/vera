/**
 * @vera-components/lightbox 0.2.6
 *
 * <vera-lightbox>: Your own links to pictures, opened in a full-screen modal dialog.
 * How it looks is `static styles`, here. What it does is @vera-components/lightbox/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/lightbox/behavior';

export class VeraLightbox extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host [data-vera-lightbox-viewer]) {
      background: var(--vera-lightbox-bg,#000);
      color: var(--vera-lightbox-fg,#fff);
    }
    :host [data-vera-lightbox-viewer]::backdrop {
      background: var(--vera-lightbox-bg,#000);
    }
    :where(:host [data-vera-lightbox-viewer]) :where([data-vera-part="caption"]) {
      box-sizing: border-box;
      inline-size: 100%;
      padding-block-start: 10px;
      padding-inline: 16px;
      background: linear-gradient(transparent,color-mix(in srgb,var(--vera-lightbox-bg,#000) 75%,transparent) 40%);
      text-align: center;
    }
    :where(:host [data-vera-lightbox-viewer]) :where([data-vera-part="bar"]) {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    :where(:host [data-vera-lightbox-viewer]) :where([data-vera-part="bar"] > :is(button,a)) {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      min-inline-size: 44px;
      min-block-size: 44px;
      padding: 0 12px;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-lightbox-bg,#000);
      color: inherit;
      font: inherit;
      text-decoration: none;
      cursor: pointer;
    }
    :host [data-vera-lightbox-viewer] [data-vera-part="bar"] > :is(button,a)[aria-disabled="true"] {
      opacity: .5;
    }
    :host [data-vera-lightbox-viewer] [data-vera-part="bar"] > :is(button,a):focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :where(:host [data-vera-lightbox-viewer]) :where([data-vera-part="count"]) {
      margin-inline-start: auto;
      padding: 6px 10px;
    }
    @media (forced-colors: active) {
      :where(:host [data-vera-lightbox-viewer]) :where([data-vera-part="bar"] > :is(button,a)) {
        border-color: ButtonText;
        background: ButtonFace;
        color: ButtonText;
      }
    }
    :where(:host [data-vera-lightbox-viewer]) {
      position: fixed;
      inset: 0;
      box-sizing: border-box;
      inline-size: 100%;
      block-size: 100%;
      max-inline-size: none;
      max-block-size: none;
      margin: 0;
      padding: 0;
      border: 0;
      overflow: hidden;
    }
    :where(:host [data-vera-lightbox-slides]) {
      display: flex;
      block-size: 100%;
      margin: 0;
      padding: 0;
      list-style: none;
      overflow-x: auto;
      overflow-y: hidden;
      scroll-snap-type: x mandatory;
      overscroll-behavior: contain;
      touch-action: pan-x;
      scrollbar-width: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }
    :where(:host [data-vera-lightbox-slides][data-vera-lightbox-zoomed]) {
      overflow-x: hidden;
      touch-action: none;
    }
    :where(:host [data-vera-lightbox-slides] > li) {
      flex: 0 0 100%;
      block-size: 100%;
      display: grid;
      grid-template: 100%/100%;
      place-items: center;
      overflow: hidden;
      scroll-snap-align: center;
      scroll-snap-stop: always;
    }
    :host [data-vera-lightbox-slides] > li > img {
      display: block;
      max-inline-size: 100%;
      max-block-size: 100%;
      grid-area: 1/1;
    }
    :host [data-vera-lightbox-slides] > li > [data-vera-part="failed"] {
      grid-area: 1/1;
      margin: 0;
      padding: 16px;
      text-align: center;
    }
    :host [data-vera-lightbox-slides] > li > [data-vera-part="caption"] {
      grid-area: 1/1;
      align-self: end;
      margin: 0;
      padding-block-end: 84px;
    }
    :host [data-vera-lightbox-viewer] > [data-vera-part="bar"] {
      position: absolute;
      inset: auto 12px 20px;
      pointer-events: none;
    }
    :host [data-vera-lightbox-viewer] > [data-vera-part="bar"] > * {
      pointer-events: auto;
    }
    :host [data-vera-lightbox-ease] {
      transition: transform 180ms ease-out;
    }
    @media (prefers-reduced-motion: reduce) {
      :host [data-vera-lightbox-ease] {
        transition: none;
      }
    }
    :host [data-vera-lightbox-viewer] [hidden] {
      display: none;
    }
  `;
}

if (!customElements.get('vera-lightbox')) customElements.define('vera-lightbox', VeraLightbox);

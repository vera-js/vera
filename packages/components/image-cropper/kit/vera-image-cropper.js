/**
 * @vera-components/image-cropper 0.2.3
 *
 * <vera-image-cropper>: Choosing a part of a picture.
 * How it looks is `static styles`, here. What it does is @vera-components/image-cropper/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/image-cropper/behavior';

export class VeraImageCropper extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host [data-vera-part="frame"] {
      border: 2px solid var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      box-shadow: 0 0 0 100vmax var(--vera-image-cropper-shade,rgb(0 0 0/.5));
      position: absolute;
      box-sizing: border-box;
      cursor: move;
      touch-action: none;
      left: calc(var(--vera-image-cropper-left)*1%);
      top: calc(var(--vera-image-cropper-top)*1%);
      width: calc(var(--vera-image-cropper-width)*1%);
      height: calc(var(--vera-image-cropper-height)*1%);
    }
    :host [data-handle]::after {
      content: "";
      position: absolute;
      inset: 6px;
      background: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      border: 2px solid var(--vera-image-cropper-edge,#fff);
      box-sizing: border-box;
    }
    @media (forced-colors: active) {
      :host [data-handle]::after {
        border-color: Highlight;
        background: Canvas;
      }
    }
    :host {
      display: block;
    }
    :host [data-vera-part="picture"] {
      position: relative;
      inline-size: fit-content;
      max-inline-size: 100%;
      overflow: clip;
      touch-action: pan-x pan-y;
      user-select: none;
      -webkit-user-select: none;
    }
    :host [data-vera-part="picture"] > img {
      display: block;
      max-inline-size: 100%;
      block-size: auto;
    }
    :host [data-vera-part="frame"][data-whole] {
      touch-action: auto;
      cursor: auto;
    }
    :host [data-handle] {
      position: absolute;
      inline-size: 24px;
      block-size: 24px;
      touch-action: none;
    }
    :host [data-handle="n"] {
      inset: 0 0 auto;
      margin: auto;
      cursor: ns-resize;
    }
    :host [data-handle="s"] {
      inset: auto 0 0;
      margin: auto;
      cursor: ns-resize;
    }
    :host [data-handle="w"] {
      inset: 0 auto 0 0;
      margin: auto;
      cursor: ew-resize;
    }
    :host [data-handle="e"] {
      inset: 0 0 0 auto;
      margin: auto;
      cursor: ew-resize;
    }
    :host [data-handle="nw"] {
      left: 0;
      top: 0;
      cursor: nwse-resize;
    }
    :host [data-handle="se"] {
      right: 0;
      bottom: 0;
      cursor: nwse-resize;
    }
    :host [data-handle="ne"] {
      right: 0;
      top: 0;
      cursor: nesw-resize;
    }
    :host [data-handle="sw"] {
      left: 0;
      bottom: 0;
      cursor: nesw-resize;
    }
    :host [data-vera-part="preview"] {
      position: relative;
      overflow: hidden;
      aspect-ratio: var(--vera-image-cropper-ratio);
    }
    :host [data-vera-part="preview"] > img {
      position: absolute;
      max-width: none;
      width: calc(10000%/var(--vera-image-cropper-width));
      height: calc(10000%/var(--vera-image-cropper-height));
      left: calc(-100%*var(--vera-image-cropper-left)/var(--vera-image-cropper-width));
      top: calc(-100%*var(--vera-image-cropper-top)/var(--vera-image-cropper-height));
    }
    :host(:not([data-vera-image-cropper=""])) :is([data-vera-part="picture"],[data-vera-part="preview"]) > img {
      rotate: calc(var(--vera-image-cropper-turn)*1deg);
    }
    :host(:is([data-vera-image-cropper="90"],[data-vera-image-cropper="270"])) [data-vera-part="picture"] {
      inline-size: var(--_vera-image-cropper-across);
      aspect-ratio: 1/var(--_vera-image-cropper-upright);
    }
    :host(:is([data-vera-image-cropper="90"],[data-vera-image-cropper="270"])) [data-vera-part="picture"] > img {
      position: absolute;
      left: 50%;
      top: 50%;
      translate: -50% -50%;
      width: calc(100%*var(--_vera-image-cropper-upright));
      max-inline-size: none;
    }
    :host(:is([data-vera-image-cropper="90"],[data-vera-image-cropper="270"])) [data-vera-part="preview"] > img {
      translate: -50% -50%;
      width: calc(10000%/var(--vera-image-cropper-width)*var(--_vera-image-cropper-upright));
      height: calc(10000%/var(--vera-image-cropper-height)/var(--_vera-image-cropper-upright));
      left: calc((5000% - 100%*var(--vera-image-cropper-left))/var(--vera-image-cropper-width));
      top: calc((5000% - 100%*var(--vera-image-cropper-top))/var(--vera-image-cropper-height));
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
    :host [data-vera-part="picture"] > img[hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-image-cropper')) customElements.define('vera-image-cropper', VeraImageCropper);

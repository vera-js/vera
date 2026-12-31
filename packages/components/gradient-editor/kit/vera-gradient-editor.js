/**
 * @vera-components/gradient-editor 0.2.6
 *
 * <vera-gradient-editor>: A CSS gradient, typed or edited.
 * How it looks is `static styles`, here. What it does is @vera-components/gradient-editor/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/gradient-editor/behavior';

export class VeraGradientEditor extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host > [data-vera-gradient-editor-panel]) {
      display: grid;
      gap: 8px;
      justify-items: start;
      max-inline-size: 360px;
      margin-block-start: 8px;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="preview"],[data-vera-part="bar"])) {
      justify-self: stretch;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="preview"])) {
      block-size: 80px;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="bar"])) {
      block-size: 24px;
      margin-block: 4px;
      margin-inline: 7px;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="handle"])) {
      border: 2px solid #fff;
      outline: 1px solid #000;
      border-radius: 4px;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="handle"])):where([data-midpoint]) {
      inline-size: 8px;
      border-radius: 50%;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="stops"])) {
      display: grid;
      gap: 4px;
      margin: 0;
      padding: 0;
      list-style: none;
      justify-self: stretch;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="stop"])) {
      display: flex;
      gap: 4px;
      align-items: center;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="color"],[data-vera-part="opacity"],[data-vera-part="position"],[data-vera-part="kind"],[data-vera-part="space"],[data-vera-part="angle"],[data-vera-part="across"],[data-vera-part="down"],[data-vera-part="add"],[data-vera-part="undo"],[data-vera-part="remove"])) {
      box-sizing: border-box;
      min-block-size: 28px;
      padding: 2px 6px;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="color"],[data-vera-part="position"])) {
      flex: 1 1 6em;
      min-inline-size: 0;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="color"])):where([type="color"]) {
      flex: none;
      inline-size: 44px;
      padding: 2px;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="angle"],[data-vera-part="across"],[data-vera-part="down"])) {
      inline-size: 6em;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="opacity"])) {
      flex: none;
      inline-size: 4.5em;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="remove"])) {
      flex: none;
      inline-size: 28px;
    }
    :host > [data-vera-gradient-editor-panel] :is(input,select,button):disabled {
      opacity: .5;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="add"],[data-vera-part="undo"],[data-vera-part="remove"])):where(:enabled:hover) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host > [data-vera-gradient-editor-panel] :is(input,select,button):focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="options"])) {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      padding-block-start: 8px;
      border-block-start: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      justify-self: stretch;
    }
    :where(:host > [data-vera-gradient-editor-panel] :is([data-vera-part="options"])) :where(label) {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    :host > [data-vera-gradient-editor-panel] :is([data-vera-part="dial"]) {
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: 50%;
      cursor: grab;
    }
    :where(:host) {
      display: block;
    }
    :host > [data-vera-gradient-editor-panel] [data-vera-part="bar"] {
      position: relative;
      touch-action: none;
      forced-color-adjust: none;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      background-size: auto, 16px 16px;
    }
    :host > [data-vera-gradient-editor-panel] [data-vera-part="handle"] {
      position: absolute;
      box-sizing: border-box;
      inline-size: 14px;
      inset-block: -4px;
      translate: -50%;
      touch-action: none;
      cursor: ew-resize;
    }
    :host > [data-vera-gradient-editor-panel] [data-vera-part="bar"][data-away] [data-held] {
      opacity: 0;
    }
    :host > [data-vera-gradient-editor-panel] [data-vera-part="dial"] {
      position: relative;
      flex: none;
      inline-size: 24px;
      block-size: 24px;
      touch-action: none;
      rotate: var(--_vera-gradient-editor-angle);
    }
    :host > [data-vera-gradient-editor-panel] [data-vera-part="dial"]::before {
      content: "";
      position: absolute;
      inset: 2px calc(50% - 1px) 50%;
      background: currentColor;
    }
    :host > [data-vera-gradient-editor-panel] [data-vera-part="dial"][data-empty]::before {
      display: none;
    }
    :host > [data-vera-gradient-editor-panel] [data-vera-part="preview"] {
      position: relative;
      forced-color-adjust: none;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      background: repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/16px 16px;
    }
    :host > [data-vera-gradient-editor-panel] [data-vera-part="preview"] > span {
      position: absolute;
      inset: 0;
      border-radius: inherit;
    }
    :host > [data-vera-gradient-editor-panel] {
      min-inline-size: 0;
      margin-inline: 0;
      padding: 0;
      border: 0;
    }
    :where(:host > [data-vera-gradient-editor-panel] [hidden], :host([hidden]:not([hidden="until-found"]))) {
      display: none;
    }
    :host > [data-vera-gradient-editor-panel][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-gradient-editor')) customElements.define('vera-gradient-editor', VeraGradientEditor);

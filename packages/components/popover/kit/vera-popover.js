/**
 * @vera-components/popover 0.2.2
 *
 * <vera-popover>: A place and a look for the popover you write.
 * How it looks is `static styles`, here. What it does is @vera-components/popover/behavior, and what stands in it is the page's own.
 * The same as a mark on an element of the page's: the package's own import.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { setup } from '@vera-components/popover/behavior';

const options = { tag: 'vera-popover', attributes: ['placement'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraPopover extends define({ ...options, shadow: false, register: false }, setup) {
  static styles = css`
    :host {
      inline-size: max-content;
      max-inline-size: min(24rem,100vi - 8px);
      padding: 1em;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
      transition: opacity .12s;
    }
    @starting-style {
      :host(:popover-open) {
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host {
        transition: none;
      }
    }
    @supports (position-area: block-end) {
      :host([popover]) {
        inset: auto;
        margin: 4px;
      }
      :host([popover]:where(:is(:popover-open, [data-vera-placed]))) {
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
      }
      :host(:is(:popover-open, [data-vera-placed])) {
        position-area: block-end span-inline-end;
      }
      :host([placement="block-start"]:is(:popover-open, [data-vera-placed])) {
        position-area: block-start span-inline-end;
      }
      :host([placement="inline-start"]:is(:popover-open, [data-vera-placed])) {
        position-area: inline-start span-block-end;
      }
      :host([placement="inline-end"]:is(:popover-open, [data-vera-placed])) {
        position-area: inline-end span-block-end;
      }
      @position-try --vera-slide {
        top: auto;
        bottom: 0;
      }
      :host([popover][data-vera-crossed]) {
        position-area: none;
      }
      :host([popover][data-vera-crossed]) {
        inset: auto;
        top: anchor(bottom);
        inset-inline-start: anchor(self-start);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host([popover][data-vera-crossed][placement="block-start"]) {
        inset: auto;
        bottom: anchor(top);
        inset-inline-start: anchor(self-start);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host([popover][data-vera-crossed][placement="inline-end"]) {
        inset: auto;
        top: anchor(top);
        inset-inline-start: anchor(self-end);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host([popover][data-vera-crossed][placement="inline-start"]) {
        inset: auto;
        top: anchor(top);
        inset-inline-end: anchor(self-start);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
    }
    :host([popover]) {
      box-sizing: border-box;
      max-block-size: calc(100vb - 8px);
      overflow: auto;
    }
    :host([popover]) {
      max-inline-size: calc(100vi - 8px);
    }
  `;
}

if (!customElements.get('vera-popover')) customElements.define('vera-popover', VeraPopover);

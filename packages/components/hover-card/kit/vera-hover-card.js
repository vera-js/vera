/**
 * @vera-components/hover-card 0.2.4
 *
 * <vera-hover-card>: A preview of where a link goes, shown on hover and keyboard focus.
 * How it looks is `static styles`, here. What it does is @vera-components/hover-card/behavior, and what stands in it is the page's own.
 * The same as a mark on an element of the page's: the package's own import.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { setup } from '@vera-components/hover-card/behavior';

const options = { tag: 'vera-hover-card', attributes: ['placement', 'delay'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraHoverCard extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      box-sizing: border-box;
      max-inline-size: min(22rem,100vi - 8px);
      max-block-size: calc(100vb - 8px);
      overflow: auto;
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
    :host([popover]) {
      inset: auto;
      margin: 4px;
    }
    :host(:is(:popover-open, [data-vera-placed])) {
      position-area: block-end;
      position-try-fallbacks: flip-block, flip-inline;
    }
    :host([placement="block-start"]:is(:popover-open, [data-vera-placed])) {
      position-area: block-start;
    }
    :host([placement="inline-start"]:is(:popover-open, [data-vera-placed])) {
      position-area: inline-start;
    }
    :host([placement="inline-end"]:is(:popover-open, [data-vera-placed])) {
      position-area: inline-end;
    }
    @position-try --vera-slide {
      top: auto;
      bottom: 0;
    }
    :host([popover][data-vera-crossed]) {
      position-area: none;
      position-anchor: auto;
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
      inset-inline-start: anchor(self-end);
      align-self: anchor-center;
      position-try-fallbacks: flip-inline;
    }
    :host([popover][data-vera-crossed][placement="inline-start"]) {
      inset: auto;
      inset-inline-end: anchor(self-start);
      align-self: anchor-center;
      position-try-fallbacks: flip-inline;
    }
  `;
}

if (!customElements.get('vera-hover-card')) customElements.define('vera-hover-card', VeraHoverCard);

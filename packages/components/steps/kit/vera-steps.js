/**
 * @vera-components/steps 0.2.5
 *
 * <vera-steps>: A look for your own ordered list that says where someone is in a sequence.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-steps', attributes: ['orientation'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraSteps extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: contents;
    }
    :host > ol {
      display: flex;
      isolation: isolate;
      margin: 0;
      padding: 0;
      list-style: none;
      counter-reset: vera-step;
    }
    :host > ol > li {
      counter-increment: vera-step;
      position: relative;
      flex: 1 1 0;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: .375em;
      text-align: center;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      padding-inline: .25em;
    }
    :host > ol > li::before {
      content: counter(vera-step);
      content: counter(vera-step) / "";
      box-sizing: border-box;
      flex: none;
      z-index: 1;
      inline-size: 1.75em;
      block-size: 1.75em;
      display: grid;
      place-items: center;
      border: 2px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: 50%;
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font-size: .875em;
      font-weight: 600;
      line-height: 1;
    }
    :host > ol > li:where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"]))))::after {
      content: "";
      position: absolute;
      inset-block-start: calc(1.75em * .4375 - 1px);
      inset-inline: -50% 50%;
      block-size: 2px;
      background: var(--vera-border-control,light-dark(#8a8a96,#686874));
    }
    :host > ol > li[data-vera-status="complete"]::before {
      content: "";
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      background: linear-gradient(45deg,#0000 34%,currentColor 0 66%,#0000 0) 29% 64%/20% 20% no-repeat, linear-gradient(-45deg,#0000 42%,currentColor 0 58%,#0000 0) 65% 53%/39% 39% no-repeat, var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host > ol > li:where(:where([data-vera-status="complete"]):not([hidden]:not([hidden="until-found"]))+*, [data-vera-status="complete"]:not([hidden]:not([hidden="until-found"]))+[hidden]:not([hidden="until-found"])+*, [data-vera-status="complete"]:not([hidden]:not([hidden="until-found"]))+[hidden]:not([hidden="until-found"])+[hidden]:not([hidden="until-found"])+*)::after {
      background: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host > ol > li:is([aria-current="step"], :has(>[aria-current="step"])) {
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font-weight: 600;
    }
    :host > ol > li > [data-vera-part="note"] {
      display: block;
      font-size: .8125em;
      font-weight: 400;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :host > ol > li[data-vera-status="error"] > [data-vera-part="note"] {
      color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host > ol > li:is([aria-current="step"], :has(>[aria-current="step"]))::before {
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      background: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      color: var(--vera-accent-fg,light-dark(#fff,#0c0c10));
    }
    :host > ol > li[data-vera-status="error"]::before {
      content: "!";
      content: "!" / "";
      border-color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host > ol > li > :is(a, button) {
      min-block-size: 24px;
      color: inherit;
      font: inherit;
      background: none;
      border: 0;
      padding: 0 .25em;
      border-radius: calc(var(--vera-radius,8px) * .5);
      text-underline-offset: .2em;
    }
    :host > ol > li > button {
      text-decoration: underline;
      cursor: pointer;
    }
    :host > ol > li > :is(a, button):focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 1px;
    }
    :host([orientation="vertical"]) > ol {
      flex-direction: column;
    }
    :host([orientation="vertical"]) > ol > li {
      flex: none;
      flex-direction: row;
      text-align: start;
      gap: .75em;
      padding-inline: 0;
      padding-block-end: 1.25em;
    }
    :host([orientation="vertical"]) > ol > li:has(>[data-vera-part="note"]) {
      display: grid;
      grid-template-columns: auto minmax(0,1fr);
      gap: 0 .75em;
      align-content: start;
    }
    :host([orientation="vertical"]) > ol > li > [data-vera-part="note"] {
      grid-column: 2;
    }
    :host([orientation="vertical"]) > ol > li:where(:nth-last-child(1 of :not([hidden]:not([hidden="until-found"])))) {
      padding-block-end: 0;
    }
    :host(:where([orientation="vertical"])) > ol > li:where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"]))))::after {
      content: none;
    }
    :host(:where([orientation="vertical"])) > ol > li:where(:nth-last-child(n+2 of :not([hidden]:not([hidden="until-found"]))))::after {
      content: "";
      position: absolute;
      inset-block: calc(1.75em * .875) 0;
      inset-inline: calc(1.75em * .4375 - 1px) auto;
      inline-size: 2px;
      block-size: auto;
      background: var(--vera-border-control,light-dark(#8a8a96,#686874));
    }
    :host(:where([orientation="vertical"])) > ol > li:where([data-vera-status="complete"])::after {
      background: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    @media (forced-colors: active) {
      :host > ol > li[data-vera-status="complete"]::before {
        forced-color-adjust: none;
        border-color: CanvasText;
        background-color: Canvas;
        color: CanvasText;
      }
      :host > ol > li:is([aria-current="step"], :has(>[aria-current="step"]))::before {
        border: 4px double Highlight;
        background: Canvas;
        color: CanvasText;
      }
      :host > ol > li::after {
        forced-color-adjust: none;
        background: CanvasText;
      }
    }
    :host > ol > li [data-vera-part="said"] {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    :host > ol[hidden]:not([hidden="until-found"]),
    :host > ol > li[hidden]:not([hidden="until-found"]) {
      display: none;
    }
    :host > ol > li > [data-vera-part="note"][hidden]:not([hidden="until-found"]),
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-steps')) customElements.define('vera-steps', VeraSteps);

/**
 * @vera-components/timeline 0.2.4
 *
 * <vera-timeline>: A look for your own ordered list of events.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-timeline', attributes: ['align'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraTimeline extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: contents;
    }
    :host > ol {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    :host > ol > li {
      position: relative;
      box-sizing: border-box;
      min-block-size: 1.25em;
      padding-block-end: 1.5em;
      padding-inline-start: calc(1.25em + .75em);
    }
    :host > ol > li:where(:nth-last-child(1 of :not([hidden]:not([hidden="until-found"])))) {
      padding-block-end: 0;
    }
    :host > ol > li::before {
      content: "";
      position: absolute;
      inset-block-start: 0;
      inset-inline: 0 auto;
      box-sizing: border-box;
      inline-size: 1.25em;
      block-size: 1.25em;
      display: grid;
      place-items: center;
      border: 2px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: 50%;
      background: var(--vera-surface,light-dark(#fff,#17171c));
      font-weight: 700;
      line-height: 1;
    }
    :host > ol > li:where(:nth-last-child(n+2 of :not([hidden]:not([hidden="until-found"]))))::after {
      content: "";
      position: absolute;
      inset-block: 1.25em 0;
      inset-inline: calc(1.25em / 2 - 1px) auto;
      inline-size: 2px;
      background: var(--vera-border-control,light-dark(#8a8a96,#686874));
    }
    :host > ol > li[aria-current]:where(:not([aria-current="false"]))::before {
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      background: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host > ol > li[data-vera-status="complete"]::before {
      content: "";
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      background: linear-gradient(45deg,#0000 34%,currentColor 0 66%,#0000 0) 29% 64%/20% 20% no-repeat, linear-gradient(-45deg,#0000 42%,currentColor 0 58%,#0000 0) 65% 53%/39% 39% no-repeat, var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host > ol > li:where([data-vera-status="complete"]):where(:nth-last-child(n+2 of :not([hidden]:not([hidden="until-found"]))))::after {
      background: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host > ol > li[data-vera-status="error"]::before {
      content: "!";
      content: "!" / "";
      border-color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host([align="alternate"]) > ol {
      container: vera-timeline/inline-size;
    }
    @container vera-timeline (inline-size>=40em) {
      :host([align="alternate"]) > ol > li:where(:nth-child(n of :not([hidden]:not([hidden="until-found"])))) {
        inline-size: 50%;
      }
      :host([align="alternate"]) > ol > li:where(:nth-child(odd of :not([hidden]:not([hidden="until-found"])))) {
        padding-inline: 0 calc(1.25em / 2 + 1em);
        text-align: end;
      }
      :host([align="alternate"]) > ol > li :is(ul, ol) {
        text-align: start;
      }
      :host([align="alternate"]) > ol > li:where(:nth-child(odd of :not([hidden]:not([hidden="until-found"]))))::before {
        inset-inline: auto calc(1.25em / -2);
      }
      :host([align="alternate"]) > ol > li:where(:nth-child(odd of :not([hidden]:not([hidden="until-found"]))))::after {
        inset-inline: auto -1px;
      }
      :host([align="alternate"]) > ol > li:where(:nth-child(even of :not([hidden]:not([hidden="until-found"])))) {
        margin-inline-start: 50%;
        padding-inline: calc(1.25em / 2 + 1em) 0;
      }
      :host([align="alternate"]) > ol > li:where(:nth-child(even of :not([hidden]:not([hidden="until-found"]))))::before {
        inset-inline: calc(1.25em / -2) auto;
      }
      :host([align="alternate"]) > ol > li:where(:nth-child(even of :not([hidden]:not([hidden="until-found"]))))::after {
        inset-inline: -1px auto;
      }
    }
    @media (forced-colors: active) {
      :host > ol > li[data-vera-status="complete"]::before {
        forced-color-adjust: none;
        border-color: CanvasText;
        background-color: Canvas;
        color: CanvasText;
      }
      :host > ol > li[aria-current]:where(:not([aria-current="false"])):not([data-vera-status])::before {
        border: .5em double Highlight;
      }
      :host > ol > li::after {
        forced-color-adjust: none;
        background: CanvasText;
      }
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-timeline')) customElements.define('vera-timeline', VeraTimeline);

/**
 * @vera-components/avatar-group 0.2.5
 *
 * <vera-avatar-group>: People's faces, overlapped, on the list you write.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-avatar-group', attributes: ['shape'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraAvatarGroup extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: contents;
    }
    :host > ul {
      display: flex;
      margin: 0;
      padding: 0;
      list-style: none;
      isolation: isolate;
      --_vera-avatar-group-overlap: calc(max(24px,var(--vera-avatar-size,2.5em))*.25);
    }
    :host > ul > li {
      flex: none;
      display: grid;
      position: relative;
    }
    :host > ul > li:where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"])))) {
      margin-inline-start: calc(var(--_vera-avatar-group-overlap)*-1);
      mask: radial-gradient(circle calc(max(24px,var(--vera-avatar-size,2.5em))/2 + 2px) at calc(var(--_vera-avatar-group-overlap) - max(24px,var(--vera-avatar-size,2.5em))/2) 50%,transparent 98%,CanvasText);
    }
    :host > ul > li:where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"])))):where(:dir(rtl)) {
      mask: radial-gradient(circle calc(max(24px,var(--vera-avatar-size,2.5em))/2 + 2px) at calc(100% - (var(--_vera-avatar-group-overlap) - max(24px,var(--vera-avatar-size,2.5em))/2)) 50%,transparent 98%,CanvasText);
    }
    :host(:where([shape="rounded"])) > ul > li:where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"])))) {
      mask: linear-gradient(to right,transparent calc(var(--_vera-avatar-group-overlap) + 2px),CanvasText 0);
    }
    :host(:where([shape="rounded"])) > ul > li:where(:nth-child(n+2 of :not([hidden]:not([hidden="until-found"])))):where(:dir(rtl)) {
      mask: linear-gradient(to left,transparent calc(var(--_vera-avatar-group-overlap) + 2px),CanvasText 0);
    }
    :host > ul > li:focus-within {
      mask: none;
      z-index: 1;
    }
    :host > ul > li > button {
      box-sizing: border-box;
      inline-size: max(24px,var(--vera-avatar-size,2.5em));
      block-size: max(24px,var(--vera-avatar-size,2.5em));
      padding: 0;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: 50%;
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    :host([shape="rounded"]) > ul > li > button {
      border-radius: var(--vera-radius,8px);
    }
    :host > ul > li > button:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host > ul[hidden]:not([hidden="until-found"]),
    :host > ul > li[hidden]:not([hidden="until-found"]) {
      display: none;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-avatar-group')) customElements.define('vera-avatar-group', VeraAvatarGroup);

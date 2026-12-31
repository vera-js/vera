/**
 * @vera-components/listbox 0.2.6
 *
 * <vera-listbox>: A listbox over your own list of checkboxes or radios, wired in place.
 * How it looks is `static styles`, here. What it does is @vera-components/listbox/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/listbox/behavior';

export class VeraListbox extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host(:not(ul,ol))) {
      display: block;
    }
    :host [role="listbox"][data-vera-part="list"] {
      box-sizing: border-box;
      max-block-size: 20em;
      overflow: auto;
      margin: 0;
      padding: 4px;
      list-style: none;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:host([layout="grid"])) :where([role="listbox"][data-vera-part="list"]) {
      display: grid;
      grid-template-columns: repeat(auto-fill,minmax(8em,1fr));
      align-content: start;
      gap: 4px;
    }
    :host([layout="grid"]) [role="listbox"][data-vera-part="list"] > :not([role="option"]) {
      grid-column: 1/-1;
    }
    :where(:host) :where([role="listbox"][data-vera-part="list"] :is(ul,ol)[role="group"]) {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    :where(:host([layout="grid"])) :where([role="listbox"][data-vera-part="list"] :is(ul,ol)[role="group"]) {
      display: grid;
      grid-template-columns: repeat(auto-fill,minmax(8em,1fr));
      gap: 4px;
    }
    :where(:host) :where([role="listbox"][data-vera-part="list"] [role="option"]) {
      display: block;
      position: relative;
      box-sizing: border-box;
      min-block-size: 24px;
      padding-block: 4px;
      padding-inline: 2em .5em;
      border-radius: calc(var(--vera-radius,8px) - 4px);
      cursor: default;
      user-select: none;
      -webkit-user-select: none;
      touch-action: manipulation;
    }
    :where(:host) :where([role="listbox"][data-vera-part="list"] [role="option"] label) {
      display: block;
    }
    :host [role="listbox"][data-vera-part="list"] [role="option"]:hover:not(:is([aria-disabled="true"],:has(:disabled))) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host [role="listbox"][data-vera-part="list"] [role="option"]:is(:has(:checked),[aria-selected="true"]:not(:has(input)))::before {
      position: absolute;
      inset-block-start: calc(4px + .35em);
      inset-inline-start: .8em;
      content: "";
      box-sizing: border-box;
      inline-size: .4em;
      block-size: .75em;
      border: solid var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      border-width: 0 .14em .14em 0;
      rotate: 45deg;
    }
    :host [role="listbox"][data-vera-part="list"] [role="option"]:is([aria-disabled="true"],:has(:disabled)) {
      opacity: .5;
    }
    :host [role="listbox"][data-vera-part="list"] [role="option"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    :where(:host) :where([role="listbox"][data-vera-part="list"] [data-vera-part="group-label"]) {
      display: block;
      margin: 0;
      padding: 8px .5em 4px;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .85em;
      font-weight: 600;
    }
    :where(:host) :where([role="listbox"][data-vera-part="list"] [data-vera-part="description"]) {
      display: block;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .85em;
    }
    :where(:host) :where([role="listbox"][data-vera-part="list"] [data-vera-part="separator"]) {
      display: block;
      block-size: 0;
      margin: 4px 0;
      padding: 0;
      border: 0;
      border-block-start: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
    }
    @media (forced-colors: active) {
      :host [role="listbox"][data-vera-part="list"] [role="option"]:is([aria-disabled="true"],:has(:disabled)) {
        opacity: 1;
        color: GrayText;
      }
      :host [role="listbox"][data-vera-part="list"] [role="option"]:focus-visible {
        outline-color: Highlight;
      }
    }
    :where(:host([hidden]:not([hidden="until-found"])), :host [hidden]:not([hidden="until-found"])) {
      display: none;
    }
    :host [role="option"] input[hidden] {
      display: none !important;
    }
  `;
}

if (!customElements.get('vera-listbox')) customElements.define('vera-listbox', VeraListbox);

/**
 * @vera-components/input 0.2.6
 *
 * <vera-input>: A text input in the user's own <input>.
 * How it looks is `static styles`, here. What it does is @vera-components/input/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/input/behavior';

export class VeraInput extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/renderer', '@verajs/styles'];

  static styles = css`
    :host {
      display: inline-flex;
      align-items: center;
      gap: .25em;
      vertical-align: middle;
      box-sizing: border-box;
      min-block-size: 2.25em;
      padding-block: 0;
      padding-inline: .75em .5em;
      border-style: solid;
      border-width: max(.0625em,1px);
      border-color: var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      transition: border-color .15s, outline-color .15s;
    }
    :host([data-vera-input-host="sm"]) {
      font-size: .875em;
    }
    :host([data-vera-input-host="lg"]) {
      font-size: 1.125em;
    }
    :where(:host) input[data-vera-input] {
      flex: 1;
      align-self: stretch;
      min-inline-size: 0;
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      outline: 0;
    }
    :host input[data-vera-input]::placeholder {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      opacity: 1;
    }
    :host(:focus-within) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host(:has(:is(input[aria-invalid="true"],input:user-invalid))) {
      border-color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host(:has(input:disabled)) {
      opacity: .5;
      cursor: not-allowed;
    }
    @media (prefers-reduced-motion: reduce) {
      :host {
        transition: none;
      }
    }
    @media (forced-colors: active) {
      :host(:focus-within) {
        outline-color: Highlight;
      }
    }
    :where(:host > [data-vera-part="clear"][data-vera-input]),
    :where(:host > [data-vera-part="reveal"][data-vera-input]) {
      display: inline-grid;
      place-items: center;
      box-sizing: border-box;
      inline-size: 1.5em;
      block-size: 1.5em;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: calc(var(--vera-radius,8px) * .5);
      background: transparent;
      color: inherit;
      font: inherit;
      line-height: 1;
      cursor: pointer;
    }
    :host > [data-vera-part="clear"][data-vera-input]::before {
      content: "×" / "";
    }
    :host > [data-vera-part="reveal"][data-vera-input]::before {
      content: "";
      border: .3em solid;
      border-radius: 50%;
    }
    :host > [data-vera-part="reveal"][data-vera-input][aria-pressed="true"]::before {
      border-width: .08em;
      padding: .22em;
    }
    :where(:host > [data-vera-part="clear"][data-vera-input]):focus-visible,
    :where(:host > [data-vera-part="reveal"][data-vera-input]):focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 1px;
    }
    :where(:host > [data-vera-part="caps-lock"][data-vera-input]) {
      display: inline-block;
      font-size: .875em;
    }
    :host input[data-vera-input]:has(~[data-vera-part="reveal"][data-vera-input])::-ms-reveal {
      display: none;
    }
    :host input[data-vera-input]:has(~[data-vera-part="clear"][data-vera-input])::-webkit-search-cancel-button {
      -webkit-appearance: none;
      appearance: none;
    }
    :where(:host > [data-vera-part="loading"][data-vera-input]) {
      display: inline-block;
      box-sizing: border-box;
      inline-size: 1em;
      block-size: 1em;
      border: .125em solid color-mix(in srgb,currentColor 25%,transparent);
      border-block-start-color: currentColor;
      border-radius: 50%;
      animation: vera-input-turn .8s linear infinite;
    }
    @keyframes vera-input-turn {
      to {
        transform: rotate(1turn);
      }
    }
    @keyframes vera-input-pulse {
      50% {
        opacity: .35;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host > [data-vera-part="loading"][data-vera-input] {
        animation: vera-input-pulse 2s ease-in-out infinite;
      }
    }
    @media (forced-colors: active) {
      :where(:host > [data-vera-part="loading"][data-vera-input]) {
        forced-color-adjust: none;
        border-color: Canvas;
        border-block-start-color: CanvasText;
      }
    }
    :host input[data-vera-input]:is(:placeholder-shown,:disabled,[readonly],[aria-expanded="true"]) ~ [data-vera-part="clear"][data-vera-input] {
      display: none;
    }
    :host([hidden]:not([hidden="until-found"])),
    :host > [data-vera-part="clear"][data-vera-input][hidden]:not([hidden="until-found"]),
    :host > [data-vera-part="reveal"][data-vera-input][hidden]:not([hidden="until-found"]),
    :host > [data-vera-part="caps-lock"][data-vera-input][hidden]:not([hidden="until-found"]),
    :host > [data-vera-part="loading"][data-vera-input][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-input')) customElements.define('vera-input', VeraInput);

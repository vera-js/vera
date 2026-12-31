/**
 * @vera-components/file-input 0.2.2
 *
 * <vera-file-input>: Your own <input type=file>, wired in place as a drop zone.
 * How it looks is `static styles`, here. What it does is @vera-components/file-input/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/file-input/behavior';

export class VeraFileInput extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      display: block;
      box-sizing: border-box;
      padding: 1em;
      border: max(.125em,1px) dashed var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host(:is([data-dragging],[data-vera-dragging])) {
      border-style: solid;
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host(:has(input[data-vera-file-input-part]:disabled)) {
      opacity: .5;
    }
    :where(:host input[data-vera-file-input-part]) {
      font: inherit;
      color: inherit;
      max-inline-size: 100%;
      min-block-size: 24px;
    }
    :where(:host input[data-vera-file-input-part]:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host input[data-vera-file-input-part]::file-selector-button {
      font: inherit;
      min-block-size: 2.25em;
      padding-inline: .75em;
      margin-inline-end: .75em;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      cursor: pointer;
    }
    :host [data-vera-part="list"][data-vera-file-input-part] {
      display: grid;
      gap: .5em;
      list-style: none;
      margin: .75em 0 0;
      padding: 0;
    }
    :where(:host [data-vera-part="file"][data-vera-file-input-part]) {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: .25em .75em;
      padding: .5em;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
    }
    :host [data-vera-part="file"][data-vera-file-input-part]:is([data-invalid],[data-vera-invalid]) {
      border-color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
      border-inline-start-width: 4px;
    }
    :host [data-vera-part="preview"][data-vera-file-input-part] {
      inline-size: 3em;
      block-size: 3em;
      object-fit: cover;
      border-radius: calc(var(--vera-radius,8px) * .5);
    }
    :where(:host [data-vera-part="name"][data-vera-file-input-part]) {
      flex: 1;
      min-inline-size: 8em;
      overflow-wrap: anywhere;
    }
    :host [data-vera-part="size"][data-vera-file-input-part] {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-variant-numeric: tabular-nums;
    }
    :where(:host [data-vera-part="reason"][data-vera-file-input-part]) {
      order: 1;
      flex: 1 0 100%;
      color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :where(:host [data-vera-part="file"][data-vera-file-input-part] > :not([data-vera-file-input-part])) {
      order: 1;
      flex: 1 0 100%;
    }
    :where(:host [data-vera-part="remove"][data-vera-file-input-part]) {
      display: inline-grid;
      place-items: center;
      flex: none;
      box-sizing: border-box;
      inline-size: max(24px,1.75em);
      block-size: max(24px,1.75em);
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: calc(var(--vera-radius,8px) * .5);
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    :host [data-vera-part="remove"][data-vera-file-input-part]:enabled:hover {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host [data-vera-part="remove"][data-vera-file-input-part]:disabled {
      cursor: default;
    }
    :where(:host [data-vera-part="remove"][data-vera-file-input-part]:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host [data-vera-part="remove"][data-vera-file-input-part]::before {
      content: "×";
      content: "×" / "";
    }
    :host [data-vera-part="refusal"][data-vera-file-input-part] {
      margin: .75em 0 0;
      color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    @media (prefers-reduced-motion: no-preference) {
      :host {
        transition: border-color .15s, background-color .15s;
      }
    }
    @media (forced-colors: active) {
      :host(:is([data-dragging],[data-vera-dragging])) {
        border-color: Highlight;
      }
      :where(:host input[data-vera-file-input-part]:focus-visible),
      :host [data-vera-part="remove"][data-vera-file-input-part]:focus-visible {
        outline-color: Highlight;
      }
      :host [data-vera-part="remove"][data-vera-file-input-part]:disabled {
        color: GrayText;
      }
    }
    :host([hidden]:not([hidden="until-found"])),
    :host [data-vera-part="list"][data-vera-file-input-part][hidden]:not([hidden="until-found"]),
    :host [data-vera-part="file"][data-vera-file-input-part][hidden]:not([hidden="until-found"]),
    :host [data-vera-part="remove"][data-vera-file-input-part][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-file-input')) customElements.define('vera-file-input', VeraFileInput);

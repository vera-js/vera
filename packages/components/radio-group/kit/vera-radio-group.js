/**
 * @vera-components/radio-group 0.2.4
 *
 * <vera-radio-group>: Your own fieldset of radios, wired in place.
 * How it looks is `static styles`, here. What it does is @vera-components/radio-group/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/radio-group/behavior';

export class VeraRadioGroup extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host(:not(fieldset))) {
      display: block;
    }
    :where(:host(:not(fieldset))) :where(fieldset) {
      border: 0;
      margin: 0;
      padding: 0;
      min-inline-size: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
    }
    :host(:not(fieldset)) legend {
      padding: 0;
      margin-block-end: 6px;
    }
    :host(:not(fieldset)[orientation="vertical"]) fieldset {
      flex-direction: column;
      align-items: flex-start;
    }
    :where(:host(:not(fieldset))) :where(label:has(> input[type="radio"])) {
      display: inline-flex;
      align-items: center;
      gap: .5em;
      min-block-size: 24px;
      position: relative;
    }
    :host(:not(fieldset)) label > input[type="radio"] {
      accent-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      margin: 0;
      flex: none;
      inline-size: 1.125em;
      block-size: 1.125em;
    }
    :host(:not(fieldset)) label:has(> input[type="radio"]:disabled) {
      opacity: .5;
    }
    :host(:not(fieldset)[appearance="segmented"]) label > input[type="radio"],
    :host(:not(fieldset)[appearance="button"]) label > input[type="radio"],
    :host(:not(fieldset)[appearance="card"]) label > input[type="radio"],
    :host(:not(fieldset)[appearance="rating"]) label > input[type="radio"] {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      opacity: 0;
      cursor: inherit;
    }
    :where(:host(:not(fieldset)[appearance="segmented"])) :where(label:has(> input[type="radio"])),
    :where(:host(:not(fieldset)[appearance="button"])) :where(label:has(> input[type="radio"])),
    :where(:host(:not(fieldset)[appearance="card"])) :where(label:has(> input[type="radio"])) {
      cursor: pointer;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      box-sizing: border-box;
      border: 1px solid transparent;
      border-radius: var(--vera-radius,8px);
      padding: .375em .75em;
    }
    :where(:host(:not(fieldset)[appearance="segmented"])) :where(label:has(> input[type="radio"]:disabled)),
    :where(:host(:not(fieldset)[appearance="button"])) :where(label:has(> input[type="radio"]:disabled)),
    :where(:host(:not(fieldset)[appearance="card"])) :where(label:has(> input[type="radio"]:disabled)) {
      cursor: default;
    }
    :host(:not(fieldset)[appearance="segmented"]) label:has(> input[type="radio"]:focus-visible),
    :host(:not(fieldset)[appearance="button"]) label:has(> input[type="radio"]:focus-visible),
    :host(:not(fieldset)[appearance="card"]) label:has(> input[type="radio"]:focus-visible),
    :host(:not(fieldset)[appearance="rating"]) label:has(> input[type="radio"]:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :where(:host(:not(fieldset)[appearance="rating"])) :where(fieldset) {
      gap: 0;
      flex-wrap: nowrap;
    }
    :host(:not(fieldset)[appearance="rating"]) label:has(> input[type="radio"]) {
      --_vera-radio-edge: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      --_vera-radio-inside: var(--vera-surface,light-dark(#fff,#17171c));
    }
    :where(:host(:not(fieldset)[appearance="rating"])) :where(label:has(> input[type="radio"])) {
      display: block;
      flex: none;
      box-sizing: border-box;
      inline-size: max(24px,2em);
      block-size: max(24px,2em);
      overflow: hidden;
      white-space: nowrap;
      text-indent: 200%;
      border-radius: 4px;
      cursor: pointer;
    }
    :host(:not(fieldset)[appearance="rating"]) label:has(> input[type="radio"]:disabled),
    :host(:not(fieldset)[appearance="rating"][readonly]) label:has(> input[type="radio"]) {
      cursor: default;
    }
    :host(:not(fieldset)[appearance="rating"]) label:is(:has(> input:checked),:has(~ label > input:checked)) {
      --_vera-radio-edge: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      --_vera-radio-inside: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    @media (hover: hover) {
      :host(:not(fieldset)[appearance="rating"]:not([readonly])) fieldset:has(label:hover > input:enabled):not(:has(input:focus-visible)) label {
        --_vera-radio-edge: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
        --_vera-radio-inside: var(--vera-surface,light-dark(#fff,#17171c));
      }
      :host(:not(fieldset)[appearance="rating"]:not([readonly])) fieldset:has(label:hover > input:enabled):not(:has(input:focus-visible)) :is(label:hover,label:has(~ label:hover)) {
        --_vera-radio-edge: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
        --_vera-radio-inside: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      }
    }
    :host(:not(fieldset)[appearance="rating"]) label:has(> input[type="radio"])::before,
    :host(:not(fieldset)[appearance="rating"]) label:has(> input[type="radio"])::after {
      content: "";
      position: absolute;
      inset: 12%;
      clip-path: var(--vera-radio-group-glyph,polygon(50% 2%,62% 37%,98% 38%,69% 60%,79% 95%,50% 74%,21% 95%,31% 60%,2% 38%,38% 37%));
      pointer-events: none;
      background: var(--_vera-radio-edge);
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    :host(:not(fieldset)[appearance="rating"]) label:has(> input[type="radio"])::after {
      scale: .7;
      background: var(--_vera-radio-inside);
    }
    :where(:host(:not(fieldset)[appearance="button"])) :where(label:has(> input[type="radio"])) {
      background: var(--vera-surface,light-dark(#fff,#17171c));
      border-color: var(--vera-border-control,light-dark(#8a8a96,#686874));
    }
    :where(:host(:not(fieldset)[appearance="button"])) :where(label:has(> input[type="radio"]:not(:checked,:disabled):hover)) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host(:not(fieldset)[appearance="button"])) :where(label:has(> input[type="radio"]:checked)) {
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      box-shadow: inset 0 0 0 1px var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :where(:host(:not(fieldset)[appearance="card"])) :where(fieldset) {
      gap: 8px;
    }
    :where(:host(:not(fieldset)[appearance="card"])) :where(label:has(> input[type="radio"])) {
      flex: 1 1 12em;
      flex-direction: column;
      align-items: flex-start;
      gap: .25em;
      background: var(--vera-surface,light-dark(#fff,#17171c));
      border-color: var(--vera-border-control,light-dark(#8a8a96,#686874));
      padding: .75em 1em;
    }
    :where(:host(:not(fieldset)[appearance="card"])) :where(label:has(> input[type="radio"]:not(:checked,:disabled):hover)) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host(:not(fieldset)[appearance="card"])) :where(label:has(> input[type="radio"]:checked)) {
      border-color: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      box-shadow: inset 0 0 0 1px var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
    }
    :host(:not(fieldset)[appearance="card"]) [data-vera-part="title"] {
      font-weight: 600;
    }
    :where(:host(:not(fieldset)[appearance="card"])) :where([data-vera-part="description"]) {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .875em;
    }
    :where(:host(:not(fieldset)[appearance="segmented"])) :where(fieldset) {
      display: inline-flex;
      flex-wrap: nowrap;
      gap: 2px;
      position: relative;
      isolation: isolate;
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
      padding: 2px;
    }
    :where(:host(:not(fieldset)[appearance="segmented"])) :where(label:has(> input[type="radio"]:checked)) {
      background: var(--vera-surface,light-dark(#fff,#17171c));
      border-color: var(--vera-border-control,light-dark(#8a8a96,#686874));
    }
    @supports (anchor-scope: --a) and (top: anchor(top)) {
      :host(:not(fieldset)[appearance="segmented"]) fieldset {
        anchor-scope: --_vera-radio;
      }
      :where(:host(:not(fieldset)[appearance="segmented"])) :where(label:has(> input[type="radio"]:checked)) {
        anchor-name: --_vera-radio;
        background: none;
        border-color: transparent;
      }
      :host(:not(fieldset)[appearance="segmented"]) fieldset:has(> label > input:checked)::after {
        content: "";
        position: absolute;
        z-index: -1;
        position-anchor: --_vera-radio;
        inset: anchor(top) anchor(right) anchor(bottom) anchor(left);
        box-sizing: border-box;
        background: var(--vera-surface,light-dark(#fff,#17171c));
        border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
        border-radius: var(--vera-radius,8px);
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      :host(:not(fieldset)[appearance="segmented"]) fieldset:is(:hover,:focus-within)::after {
        transition: inset 160ms ease;
      }
    }
    @media (forced-colors: active) {
      :where(:host(:not(fieldset)[appearance="segmented"])) :where(label:has(> input[type="radio"])),
      :host(:not(fieldset)[appearance="button"]) label:has(> input[type="radio"]),
      :host(:not(fieldset)[appearance="card"]) label:has(> input[type="radio"]) {
        border-color: ButtonText;
      }
      :host(:not(fieldset)[appearance="segmented"]) label:has(> input[type="radio"]:checked),
      :host(:not(fieldset)[appearance="button"]) label:has(> input[type="radio"]:checked),
      :host(:not(fieldset)[appearance="card"]) label:has(> input[type="radio"]:checked) {
        border-color: Highlight;
        outline: 1px solid Highlight;
      }
      :host(:not(fieldset)) label:has(> input[type="radio"]:disabled) {
        opacity: 1;
        color: GrayText;
      }
      :host(:not(fieldset)[appearance="segmented"]) label:has(> input[type="radio"]:disabled),
      :host(:not(fieldset)[appearance="button"]) label:has(> input[type="radio"]:disabled),
      :host(:not(fieldset)[appearance="card"]) label:has(> input[type="radio"]:disabled) {
        border-color: GrayText;
      }
      :host(:not(fieldset)[appearance="segmented"]) label:has(> input[type="radio"]:focus-visible),
      :host(:not(fieldset)[appearance="button"]) label:has(> input[type="radio"]:focus-visible),
      :host(:not(fieldset)[appearance="card"]) label:has(> input[type="radio"]:focus-visible),
      :host(:not(fieldset)[appearance="rating"]) label:has(> input[type="radio"]:focus-visible) {
        outline: 2px solid Highlight;
      }
      :host(:not(fieldset)[appearance="rating"]) label:has(> input[type="radio"]) {
        forced-color-adjust: none;
      }
      :host(:not(fieldset)[appearance="rating"]) label:has(> input[type="radio"])::before {
        background: CanvasText;
      }
      :host(:not(fieldset)[appearance="rating"]) label:has(> input[type="radio"])::after {
        background: Canvas;
      }
      :host(:not(fieldset)[appearance="rating"]) label:is(:has(> input:checked),:has(~ label > input:checked))::before,
      :host(:not(fieldset)[appearance="rating"]) label:is(:has(> input:checked),:has(~ label > input:checked))::after {
        background: Highlight;
      }
      :host(:not(fieldset)[appearance="rating"]) label:has(> input[type="radio"]:disabled)::before,
      :host(:not(fieldset)[appearance="rating"]) label:is(:has(> input:checked),:has(~ label > input:checked)):has(> input:disabled)::after {
        background: GrayText;
      }
    }
    :where(:host([hidden]:not([hidden="until-found"])), :host :is(fieldset,label)[hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-radio-group')) customElements.define('vera-radio-group', VeraRadioGroup);

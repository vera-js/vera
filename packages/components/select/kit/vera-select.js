/**
 * @vera-components/select 0.2.6
 *
 * <vera-select>: A select of its own drawing that submits in a form as the native one does.
 * How it looks is `static styles`, here. What it does is @vera-components/select/behavior.
 */
import { css } from '@verajs/styles';
import { VeraSelect as Behavior } from '@vera-components/select/behavior';

export class VeraSelect extends Behavior {
  static styles = css`
    :host(:not([hidden])), :host([hidden="until-found"]) {
      display: block;
      position: relative;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:scope:not([hidden]), :scope[hidden="until-found"]) {
      display: block;
      position: relative;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }

    :where([part='trigger']) {
      display: flex;
      align-items: center;
      gap: 6px;
      inline-size: 100%;
      min-block-size: 2.25em;
      padding: 4px 28px 4px 10px;
      box-sizing: border-box;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    :host([sizing='options']:not([multi])),
    :where(:scope[sizing='options']:not([multi])) {
      inline-size: fit-content;
    }
    :where([part='trigger'][aria-disabled='true']) {
      opacity: 0.55;
      cursor: default;
    }
    :host([aria-invalid='true']) :where([part='trigger']),
    :where(:scope[aria-invalid='true']) :where([part='trigger']) {
      border-color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :where([part='trigger']):focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :where([part='trigger'])::after {
      content: '';
      position: absolute;
      inset-inline-end: 10px;
      inset-block-start: 50%;
      inline-size: 7px;
      block-size: 7px;
      border: solid var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      border-width: 0 1.5px 1.5px 0;
      transform: translateY(-70%) scaleY(1) rotate(45deg);
      pointer-events: none;
    }
    :where([part='trigger'][data-state='open'])::after {
      transform: translateY(-30%) scaleY(-1) rotate(45deg);
    }
    :where([part='value']) {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
      min-block-size: 1lh;
    }
    :where([data-longest]) {
      display: inline-grid;
      gap: 0;
    }
    :where([data-longest])::after {
      content: attr(data-longest);
      block-size: 0;
      overflow: hidden;
      visibility: hidden;
      white-space: pre;
    }
    :where([part='pill']) {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 0 0 0 8px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) 14%, transparent);
      font-size: 0.92em;
    }
    :where([part='pill-icon']) {
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
    }
    :where([part='pill-remove']) {
      display: grid;
      place-items: center;
      inline-size: 24px;
      block-size: 24px;
      border: 0;
      border-radius: 999px;
      padding: 0;
      background: transparent;
      color: inherit;
      font-size: 14px;
      cursor: pointer;
    }
    :where([part='pill-remove']):hover {
      background: color-mix(in srgb, var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) 25%, transparent);
    }
    :where([part='clear']) {
      display: grid;
      place-items: center;
      flex-shrink: 0;
      margin-inline-start: auto;
      inline-size: 24px;
      block-size: 24px;
      border: 0;
      border-radius: 999px;
      padding: 0;
      background: transparent;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: 14px;
      cursor: pointer;
    }
    :where([part='clear']):hover {
      background: color-mix(in srgb, var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) 25%, transparent);
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where([part='value']:empty)::before {
      content: attr(data-placeholder);
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }

    :where([part='menu']) {
      position: absolute;
      inset-inline: 0;
      inset-block-start: calc(100% + 4px);
      z-index: 50;
      display: flex;
      flex-direction: column;
      max-block-size: min(360px, 70vh);
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: min(var(--vera-radius,8px), 14px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
      overflow: hidden;
    }
    :where([part='menu'][data-state='closed']) {
      opacity: 0;
      translate: 0 -6px;
      visibility: hidden;
      pointer-events: none;
    }
    @supports (top: anchor(bottom)) and (position-area: block-end) {
      :where([part='menu'][popover]) {
        position: fixed;
        inset: auto;
        padding: 0;
        box-sizing: border-box;
        margin-block: 4px;
        max-block-size: min(360px, 70vh, calc(100% - 8px));
        inline-size: max-content;
        max-inline-size: min(28rem, calc(100vw - 16px));
        margin-inline: 0;
      }
      :where([part='menu'][popover]:popover-open) {
        position-area: block-end span-inline-end;
        min-inline-size: anchor-size(width);
      }
      :where([part='menu'][popover][data-side='top']:popover-open) {
        position-area: block-start span-inline-end;
      }
      :where([part='menu'][popover]:not(:popover-open)) {
        display: none;
      }
      :where([part='menu'][popover]:popover-open) {
        @starting-style {
          opacity: 0;
          translate: 0 -6px;
        }
      }
      :where([part='menu'][popover][data-side='top'][data-state='closed']) {
        translate: 0 6px;
      }
      :where([part='menu'][popover][data-side='top']:popover-open) {
        @starting-style {
          translate: 0 6px;
        }
      }
    }

    @media (prefers-reduced-motion: no-preference) {
      :where([part='menu']) {
        transition:
          opacity 140ms ease,
          translate 140ms ease;
      }
      :where([part='menu'][data-state='closed']) {
        transition:
          opacity 140ms ease,
          translate 140ms ease,
          visibility 140ms;
      }
      :where([part='trigger'])::after {
        transition: transform 140ms ease;
      }
      :where([part='option'])::before {
        transition:
          scale 140ms ease,
          inline-size 140ms ease,
          margin-inline-end 140ms ease;
      }
    }
    :where([part='search']) {
      padding: 7px 9px;
      border: 0;
      border-block-end: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      background: transparent;
      color: inherit;
      font: inherit;
      outline: none;
    }
    :where([part='list']) {
      margin: 0;
      padding: 3px;
      list-style: none;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    :where([part='option']) {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 6px 8px;
      border-radius: min(calc(var(--vera-radius,8px) - 2px), 8px);
      cursor: pointer;
    }
    :where([part='option-icon']) {
      display: flex;
      align-items: center;
      flex-shrink: 0;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :where([part='option-label']) {
      display: flex;
      flex-direction: column;
      min-inline-size: 0;
    }
    :where([part='option-description']) {
      font-size: 0.85em;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :where([part='group']) {
      display: contents;
    }
    :where([part='group-label']) {
      display: block;
      padding: 6px 8px 2px;
      font-size: 0.78em;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :where([part='status']) {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    :where([part='option'][data-active]) {
      background: color-mix(in srgb, var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) 16%, transparent);
    }
    :where([part='option'][aria-disabled='true']) {
      opacity: 0.45;
      cursor: default;
    }
    :where([part='option'])::before {
      content:"";box-sizing:border-box;inline-size:.4em;block-size:.75em;border:solid var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));border-width:0 .14em .14em 0;rotate:45deg;
      border-width: 0 2px 2px 0;
      flex: none;
      align-self: center;
      inline-size: 0;
      margin-inline-end: -9px;
      scale: 0;
    }
    :where([part='option'][aria-selected='true'])::before {
      inline-size: 0.4em;
      margin-inline: 3px;
      scale: 1;
    }
    :where([part='option'][data-create])::before {
      content: none;
    }
    :where([part='option'][data-create]) {
      color: color-mix(in oklch, var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))), var(--vera-fg,light-dark(#0f0f14,#f2f2f5)) 20%);
    }
    :where([part='empty']) {
      margin: 0;
      padding: 8px 10px;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :where([part='empty'][data-state='hidden']) {
      display: none;
    }
    :where([part='overflow']) {
      margin: 0;
      padding: 6px 10px;
      border-block-start: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: 0.85em;
    }
    :where([part='overflow'][data-state='hidden']) {
      display: none;
    }
    @media (forced-colors: active) {
      :where([part='option'][data-active]) {
        outline: 2px solid Highlight;
        outline-offset: -2px;
      }
    }
  `;
}

if (!customElements.get('vera-select')) customElements.define('vera-select', VeraSelect);

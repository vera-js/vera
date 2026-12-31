/**
 * @vera-components/tabs 0.2.5
 *
 * <vera-tabs>: Tabs over the author's own buttons and panels.
 * How it looks is `static styles`, here. What it does is @vera-components/tabs/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/tabs/behavior';

export class VeraTabs extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host > [data-vera-part="tablist"] {
      position: relative;
      display: flex;
      gap: 2px;
      overflow-x: auto;
      scrollbar-width: thin;
      border-block-end: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
    }
    :host > [data-vera-part="tablist"][aria-orientation="vertical"] {
      flex-direction: column;
      overflow-x: visible;
      border-block-end: 0;
      border-inline-start: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
    }
    :host > [data-vera-part="tablist"] > [role="tab"] {
      flex: none;
      padding: 8px 14px;
      border: 0;
      background: none;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font: inherit;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
    }
    :host > [data-vera-part="tablist"] > [role="tab"]:hover,
    :host > [data-vera-part="tablist"] > [role="tab"][aria-selected="true"] {
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host > [data-vera-part="tablist"][aria-orientation="vertical"] > [role="tab"] {
      text-align: start;
      padding-inline-start: 16px;
    }
    :host > [data-vera-part="tablist"] > [role="tab"]:disabled,
    :host > [data-vera-part="tablist"] > [role="tab"][aria-disabled="true"] {
      opacity: .5;
      cursor: default;
    }
    :host > [data-vera-part="tablist"] > [role="tab"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
      border-radius: var(--vera-radius,8px);
    }
    @supports (anchor-scope: --a) and (top: anchor(bottom)) {
      :host > [data-vera-part="tablist"] {
        anchor-scope: --_vera-tabs;
      }
      :host > [data-vera-part="tablist"] > [role="tab"][aria-selected="true"] {
        anchor-name: --_vera-tabs;
      }
      :host > [data-vera-part="tablist"]::after {
        content: "";
        position: absolute;
        position-anchor: --_vera-tabs;
        transform-origin: 0 0;
        left: anchor(left);
        width: anchor-size(width);
        top: calc(anchor(bottom) - 2px);
        height: 2px;
        border-radius: 2px;
        background: var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
        pointer-events: none;
      }
      :host > [data-vera-part="tablist"][aria-orientation="vertical"]::after {
        left: -1px;
        width: 2px;
        top: anchor(top);
        height: anchor-size(height);
      }
      :host > [data-vera-part="tablist"][aria-orientation="vertical"]:dir(rtl)::after {
        left: auto;
        right: -1px;
      }
    }
    @supports not ((anchor-scope: --a) and (top: anchor(bottom))) {
      :host > [data-vera-part="tablist"] > [role="tab"][aria-selected="true"] {
        box-shadow: inset 0 -2px 0 var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      }
      :host > [data-vera-part="tablist"][aria-orientation="vertical"] > [role="tab"][aria-selected="true"] {
        box-shadow: inset 2px 0 0 var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      }
      :host > [data-vera-part="tablist"][aria-orientation="vertical"]:dir(rtl) > [role="tab"][aria-selected="true"] {
        box-shadow: inset -2px 0 0 var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)));
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      :host > [data-vera-part="tablist"] > [role="tab"] {
        transition: color 120ms ease;
      }
    }
    @media (forced-colors: active) {
      :host > [data-vera-part="tablist"]::after {
        background: Highlight;
      }
      :host > [data-vera-part="tablist"] > [role="tab"][aria-selected="true"] {
        font-weight: bold;
      }
    }
    :host > [data-vera-part="tablist"][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-tabs')) customElements.define('vera-tabs', VeraTabs);

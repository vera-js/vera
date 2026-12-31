/**
 * @vera-components/menubar 0.2.4
 *
 * <vera-menubar>: A row of menus for an application, over the menus you have.
 * How it looks is `static styles`, here. What it does is @vera-components/menubar/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/menubar/behavior';

export class VeraMenubar extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host) {
      display: flex;
      flex-wrap: wrap;
      gap: 2px;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :where(:host > :is(button,a[href],[role="menuitem"]), :host > * > [slot="trigger"]) {
      box-sizing: border-box;
      min-block-size: 24px;
      margin: 0;
      padding: 4px 10px;
      border: 0;
      border-radius: var(--vera-radius,8px);
      background: none;
      color: inherit;
      font: inherit;
      text-decoration: none;
      cursor: default;
    }
    :where(:host > :is(button,a[href],[role="menuitem"]):hover, :host > * > [slot="trigger"]:hover),
    :where(:host > * > [slot="trigger"][data-vera-expanded], :host > [popovertarget][data-vera-expanded]) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host > :is(button,a[href],[role="menuitem"]):is(:disabled,[aria-disabled="true"]), :host > * > [slot="trigger"]:is(:disabled,[aria-disabled="true"])) {
      opacity: .5;
      background: none;
    }
    :where(:host > :is(button,a[href],[role="menuitem"]):focus-visible, :host > * > [slot="trigger"]:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    @media (forced-colors: active) {
      :where(:host > * > [slot="trigger"][data-vera-expanded], :host > [popovertarget][data-vera-expanded]) {
        background: Highlight;
        color: HighlightText;
        forced-color-adjust: none;
      }
      :where(:host > :is(button,a[href],[role="menuitem"]):is(:disabled,[aria-disabled="true"]), :host > * > [slot="trigger"]:is(:disabled,[aria-disabled="true"])) {
        opacity: 1;
        color: GrayText;
      }
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-menubar')) customElements.define('vera-menubar', VeraMenubar);

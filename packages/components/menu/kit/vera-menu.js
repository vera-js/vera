/**
 * @vera-components/menu 0.2.6
 *
 * <vera-menu>: An action menu over the author's own markup.
 * How it looks is `static styles`, here. What it does is @vera-components/menu/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/menu/behavior';

export class VeraMenu extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host([popover]),
    :where(:host [data-vera-menu][popover]) {
      min-inline-size: 10rem;
      padding: 4px;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
      font: inherit;
    }
    :host([popover]:focus),
    :where(:host [data-vera-menu][popover]):focus {
      outline: none;
    }
    :host([popover][data-vera-placement="inline-end"]),
    :host [data-vera-menu][popover][data-vera-placement="inline-end"] {
      --_vera-menu-edge: -5px;
    }
    :where(:host([popover])) :where(button, a[href], [role^="menuitem"]),
    :where(:host [data-vera-menu][popover]) :where(button, a[href], [role^="menuitem"]) {
      display: flex;
      align-items: center;
      gap: 8px;
      inline-size: 100%;
      box-sizing: border-box;
      padding: 6px 8px;
      border: 0;
      border-radius: calc(var(--vera-radius,8px) - 4px);
      background: none;
      color: inherit;
      font: inherit;
      text-align: start;
      text-decoration: none;
      cursor: default;
    }
    :where(:host([popover])) :where(button, a[href], [role^="menuitem"]):focus,
    :where(:host [data-vera-menu][popover]) :where(button, a[href], [role^="menuitem"]):focus {
      outline: none;
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host([popover])) :where(button, a[href], [role^="menuitem"]):hover:not(:disabled,[aria-disabled="true"]),
    :host [data-vera-menu][popover] :where(button, a[href], [role^="menuitem"]):hover:not(:disabled,[aria-disabled="true"]) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :host([popover]) :where(button, a[href], [role^="menuitem"]):is(:disabled,[aria-disabled="true"]),
    :host [data-vera-menu][popover] :where(button, a[href], [role^="menuitem"]):is(:disabled,[aria-disabled="true"]) {
      opacity: .5;
    }
    :where(:host([popover])) :where(button, a[href], [role^="menuitem"]) :where(kbd, vera-kbd, [data-vera-keys]),
    :where(:host [data-vera-menu][popover]) :where(button, a[href], [role^="menuitem"]) :where(kbd, vera-kbd, [data-vera-keys]) {
      margin-inline-start: auto;
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      font-size: .85em;
    }
    :where(:host([popover])) :where(button, a[href], [role^="menuitem"])[aria-checked]::before,
    :where(:host [data-vera-menu][popover]) :where(button, a[href], [role^="menuitem"])[aria-checked]::before {
      content: "";
      flex: none;
      inline-size: 1em;
      text-align: center;
    }
    :where(:host([popover])) :where(button, a[href], [role^="menuitem"])[aria-checked="true"]:not([role="menuitemradio"])::before,
    :where(:host [data-vera-menu][popover]) :where(button, a[href], [role^="menuitem"])[aria-checked="true"]:not([role="menuitemradio"])::before {
      margin-inline: .2em .4em;
      translate: 0 -.1em;
      content: "";
      box-sizing: border-box;
      inline-size: .4em;
      block-size: .75em;
      border: solid;
      border-width: 0 .14em .14em 0;
      rotate: 45deg;
    }
    :where(:host([popover])) :where(button, a[href], [role^="menuitem"])[role="menuitemradio"][aria-checked="true"]::before,
    :host [data-vera-menu][popover] :where(button, a[href], [role^="menuitem"])[role="menuitemradio"][aria-checked="true"]::before {
      content: "•";
      content: "•" / "";
    }
    :host([popover]) :where([data-vera-menu] > [slot="trigger"], [popovertarget][aria-haspopup="menu"])::after,
    :host [data-vera-menu][popover] :where([data-vera-menu] > [slot="trigger"], [popovertarget][aria-haspopup="menu"])::after {
      content: "";
      flex: none;
      box-sizing: border-box;
      inline-size: .45em;
      block-size: .45em;
      margin-inline-start: auto;
      border: solid currentColor;
      border-width: 1.5px 1.5px 0 0;
      rotate: 45deg;
    }
    :host([popover]) :where([data-vera-menu] > [slot="trigger"], [popovertarget][aria-haspopup="menu"]):dir(rtl)::after,
    :host [data-vera-menu][popover] :where([data-vera-menu] > [slot="trigger"], [popovertarget][aria-haspopup="menu"]):dir(rtl)::after {
      rotate: 225deg;
    }
    :where(:host([popover])) :where([data-vera-menu] > [slot="trigger"][data-vera-expanded], [popovertarget][data-vera-expanded]),
    :where(:host [data-vera-menu][popover]) :where([data-vera-menu] > [slot="trigger"][data-vera-expanded], [popovertarget][data-vera-expanded]) {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
    }
    :where(:host([popover])) :where([data-vera-menu]:not([popover],[hidden])),
    :where(:host [data-vera-menu][popover]) :where([data-vera-menu]:not([popover],[hidden])) {
      display: block;
    }
    :where(:host([popover])) :where(hr),
    :where(:host [data-vera-menu][popover]) :where(hr) {
      margin: 4px 0;
      border: 0;
      border-block-start: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
    }
    @media (prefers-reduced-motion: no-preference) {
      :host([popover]),
      :where(:host [data-vera-menu][popover]) {
        transition: opacity 120ms ease, display 120ms allow-discrete, overlay 120ms allow-discrete;
      }
      :where(:host([popover])) :where(button, a[href], [role^="menuitem"]),
      :host [data-vera-menu][popover] :where(button, a[href], [role^="menuitem"]) {
        transition: background-color 120ms ease;
      }
      :host([popover]:not(:popover-open)),
      :host [data-vera-menu][popover]:not(:popover-open) {
        opacity: 0;
      }
      @starting-style {
        :host([popover]:popover-open),
        :host [data-vera-menu][popover]:popover-open {
          opacity: 0;
        }
      }
    }
    @media (forced-colors: active) {
      :where(:host([popover])) :where(button, a[href], [role^="menuitem"]):focus,
      :where(:host [data-vera-menu][popover]) :where(button, a[href], [role^="menuitem"]):focus {
        forced-color-adjust: none;
        background: Highlight;
        color: HighlightText;
      }
      :host([popover]) :where(button, a[href], [role^="menuitem"]):focus :where(kbd, vera-kbd, [data-vera-keys]),
      :host [data-vera-menu][popover] :where(button, a[href], [role^="menuitem"]):focus :where(kbd, vera-kbd, [data-vera-keys]) {
        color: HighlightText;
      }
    }
    :where(:host([popover])) :where(button, a[href], [role^="menuitem"]):where([hidden]:not([hidden="until-found"])),
    :host [data-vera-menu][popover] :where(button, a[href], [role^="menuitem"])[hidden]:not([hidden="until-found"]) {
      display: none;
    }
    @supports (position-anchor: --a) {
      :where(:host([popover])),
      :where(:host [data-vera-menu][popover]) {
        position: fixed;
        inset: auto;
        margin: 4px 0;
        position-anchor: var(--_vera-menu-anchor);
        max-block-size: calc(100dvh - 16px);
        overflow-y: auto;
      }
      :where(:host([popover])):where(:is(:popover-open,[data-vera-placed])),
      :where(:host [data-vera-menu][popover]):where(:is(:popover-open,[data-vera-placed])) {
        position-area: block-end span-inline-end;
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
      }
      :host([popover][data-vera-placement="inline-end"]),
      :host [data-vera-menu][popover][data-vera-placement="inline-end"] {
        margin: var(--_vera-menu-edge,0) 2px;
      }
      :where(:host([popover])):where([data-vera-placement="inline-end"]):where(:is(:popover-open,[data-vera-placed])),
      :where(:host [data-vera-menu][popover]):where([data-vera-placement="inline-end"]):where(:is(:popover-open,[data-vera-placed])) {
        position-area: inline-end span-block-end;
        position-try-fallbacks: flip-inline, flip-block, flip-block flip-inline, block-end span-inline-end;
      }
      @position-try --vera-slide {
        top: auto;
        bottom: 0;
      }
      :where(:where(:host([popover]))[data-vera-crossed]),
      :where(:host :where([data-vera-menu][popover])[data-vera-crossed]) {
        position-area: none;
      }
      :host([popover][data-vera-crossed]),
      :host [data-vera-menu][popover][data-vera-crossed] {
        inset: auto;
        top: anchor(bottom);
        inset-inline-start: anchor(self-start);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host([popover][data-vera-crossed][data-vera-placement="block-start"]),
      :host [data-vera-menu][popover][data-vera-crossed][data-vera-placement="block-start"] {
        inset: auto;
        bottom: anchor(top);
        inset-inline-start: anchor(self-start);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host([popover][data-vera-crossed][data-vera-placement="inline-end"]),
      :host [data-vera-menu][popover][data-vera-crossed][data-vera-placement="inline-end"] {
        inset: auto;
        top: anchor(top);
        inset-inline-start: anchor(self-end);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
      :host([popover][data-vera-crossed][data-vera-placement="inline-start"]),
      :host [data-vera-menu][popover][data-vera-crossed][data-vera-placement="inline-start"] {
        inset: auto;
        top: anchor(top);
        inset-inline-end: anchor(self-start);
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --vera-slide, flip-inline --vera-slide;
      }
    }
  `;
}

if (!customElements.get('vera-menu')) customElements.define('vera-menu', VeraMenu);

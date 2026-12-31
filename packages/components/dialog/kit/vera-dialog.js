/**
 * @vera-components/dialog 0.2.4
 *
 * <vera-dialog>: A modal dialog over the author's own <dialog>.
 * How it looks is `static styles`, here. What it does is @vera-components/dialog/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/dialog/behavior';

export class VeraDialog extends define({ ...options, shadow: false, register: false }, setup) {
  static styles = css`
    :host > dialog[data-vera-part="dialog"] > [data-vera-part="handle"] {
      display: grid;
      place-items: center;
      block-size: 24px;
      margin-block: -16px 8px;
    }
    :host > dialog[data-vera-part="dialog"] > [data-vera-part="handle"]::before {
      content: "";
      inline-size: 36px;
      block-size: 4px;
      border-radius: 2px;
      background: var(--vera-border,light-dark(#e4e4ea,#2e2e37));
    }
    @media (forced-colors: active) {
      :host > dialog[data-vera-part="dialog"] > [data-vera-part="handle"]::before {
        background: CanvasText;
      }
    }
    :host > dialog[data-vera-part="dialog"] {
      box-sizing: border-box;
      max-inline-size: min(32rem,calc(100vw - 32px));
      max-block-size: calc(100dvh - 32px);
      padding: 24px;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: calc(var(--vera-radius,8px) + 4px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      box-shadow: var(--vera-shadow,0 1px 2px light-dark(rgb(0 0 0/.05),rgb(0 0 0/.4)),0 8px 24px -8px light-dark(rgb(0 0 0/.14),rgb(0 0 0/.6)));
    }
    :host > dialog[data-vera-part="dialog"]::backdrop {
      background: var(--vera-dialog-backdrop,rgb(0 0 0/.45));
      backdrop-filter: blur(2px);
    }
    @media (prefers-reduced-motion: no-preference) {
      :host > dialog[data-vera-part="dialog"],
      :host > dialog[data-vera-part="dialog"]::backdrop {
        transition: opacity 160ms ease, translate 160ms ease, display 160ms allow-discrete, overlay 160ms allow-discrete;
      }
      :host > dialog[data-vera-part="dialog"]:not([open]),
      :host > dialog[data-vera-part="dialog"]:not([open])::backdrop {
        opacity: 0;
      }
      @starting-style {
        :host > dialog[data-vera-part="dialog"][open],
        :host > dialog[data-vera-part="dialog"][open]::backdrop {
          opacity: 0;
        }
      }
      @media (width>=640px) {
        :where(:host([placement="bottom"])) > :where(dialog[data-vera-part="dialog"]):not([open]) {
          translate: 0 100%;
        }
        :where(:host([placement="top"])) > :where(dialog[data-vera-part="dialog"]):not([open]) {
          translate: 0 -100%;
        }
        :where(:host([placement="end"])) > :where(dialog[data-vera-part="dialog"]):not([open]),
        :where(:host([placement="start"])) > :where(dialog[data-vera-part="dialog"]):not([open]):dir(rtl) {
          translate: 100% 0;
        }
        :host([placement="start"]) > dialog[data-vera-part="dialog"]:not([open]):dir(ltr),
        :host([placement="end"]) > dialog[data-vera-part="dialog"]:not([open]):dir(rtl) {
          translate: -100% 0;
        }
        @starting-style {
          :where(:host([placement="bottom"])) > :where(dialog[data-vera-part="dialog"])[open] {
            translate: 0 100%;
          }
          :where(:host([placement="top"])) > :where(dialog[data-vera-part="dialog"])[open] {
            translate: 0 -100%;
          }
          :where(:host([placement="end"])) > :where(dialog[data-vera-part="dialog"])[open],
          :host([placement="start"]) > dialog[data-vera-part="dialog"][open]:dir(rtl) {
            translate: 100% 0;
          }
          :host([placement="start"]) > dialog[data-vera-part="dialog"][open]:dir(ltr),
          :host([placement="end"]) > dialog[data-vera-part="dialog"][open]:dir(rtl) {
            translate: -100% 0;
          }
        }
      }
      @media (width<640px) {
        :where(:host(:is([placement-narrow="bottom"],[placement="bottom"]:not([placement-narrow])))) > :where(dialog[data-vera-part="dialog"]):not([open]) {
          translate: 0 100%;
        }
        :where(:host(:is([placement-narrow="top"],[placement="top"]:not([placement-narrow])))) > :where(dialog[data-vera-part="dialog"]):not([open]) {
          translate: 0 -100%;
        }
        :where(:host(:is([placement-narrow="end"],[placement="end"]:not([placement-narrow])))) > :where(dialog[data-vera-part="dialog"]):not([open]),
        :host(:is([placement-narrow="start"],[placement="start"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"]:not([open]):dir(rtl) {
          translate: 100% 0;
        }
        :host(:is([placement-narrow="start"],[placement="start"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"]:not([open]):dir(ltr),
        :host(:is([placement-narrow="end"],[placement="end"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"]:not([open]):dir(rtl) {
          translate: -100% 0;
        }
        @starting-style {
          :where(:host(:is([placement-narrow="bottom"],[placement="bottom"]:not([placement-narrow])))) > :where(dialog[data-vera-part="dialog"])[open] {
            translate: 0 100%;
          }
          :where(:host(:is([placement-narrow="top"],[placement="top"]:not([placement-narrow])))) > :where(dialog[data-vera-part="dialog"])[open] {
            translate: 0 -100%;
          }
          :where(:host(:is([placement-narrow="end"],[placement="end"]:not([placement-narrow])))) > :where(dialog[data-vera-part="dialog"])[open],
          :host(:is([placement-narrow="start"],[placement="start"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"][open]:dir(rtl) {
            translate: 100% 0;
          }
          :host(:is([placement-narrow="start"],[placement="start"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"][open]:dir(ltr),
          :host(:is([placement-narrow="end"],[placement="end"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"][open]:dir(rtl) {
            translate: -100% 0;
          }
        }
      }
    }
    :host > dialog[data-vera-part="dialog"] {
      overscroll-behavior: contain;
      margin: auto;
    }
    :host([nonmodal]) > dialog[data-vera-part="dialog"] {
      position: fixed;
      inset: 0;
      z-index: 50;
    }
    :host > dialog[data-vera-part="dialog"] > [data-vera-part="handle"] {
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      cursor: grab;
    }
    @media (width>=640px) {
      :host([placement="end"]) > dialog[data-vera-part="dialog"],
      :host([placement="start"]) > dialog[data-vera-part="dialog"] {
        margin-block: 0;
        max-block-size: none;
        block-size: 100dvh;
        border-radius: 0;
      }
      :host([placement="end"]) > dialog[data-vera-part="dialog"] {
        margin-inline: auto 0;
      }
      :host([placement="start"]) > dialog[data-vera-part="dialog"] {
        margin-inline: 0 auto;
      }
      :host([placement="bottom"]) > dialog[data-vera-part="dialog"],
      :host([placement="top"]) > dialog[data-vera-part="dialog"] {
        margin-inline: 0;
        max-inline-size: none;
        inline-size: 100%;
      }
      :host([placement="bottom"]) > dialog[data-vera-part="dialog"] {
        margin-block: auto 0;
        border-end-start-radius: 0;
        border-end-end-radius: 0;
      }
      :host([placement="top"]) > dialog[data-vera-part="dialog"] {
        margin-block: 0 auto;
        border-start-start-radius: 0;
        border-start-end-radius: 0;
      }
    }
    @media (width<640px) {
      :host(:is([placement-narrow="end"],[placement="end"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"],
      :host(:is([placement-narrow="start"],[placement="start"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"] {
        margin-block: 0;
        max-block-size: none;
        block-size: 100dvh;
        border-radius: 0;
      }
      :host(:is([placement-narrow="end"],[placement="end"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"] {
        margin-inline: auto 0;
      }
      :host(:is([placement-narrow="start"],[placement="start"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"] {
        margin-inline: 0 auto;
      }
      :host(:is([placement-narrow="bottom"],[placement="bottom"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"],
      :host(:is([placement-narrow="top"],[placement="top"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"] {
        margin-inline: 0;
        max-inline-size: none;
        inline-size: 100%;
      }
      :host(:is([placement-narrow="bottom"],[placement="bottom"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"] {
        margin-block: auto 0;
        border-end-start-radius: 0;
        border-end-end-radius: 0;
      }
      :host(:is([placement-narrow="top"],[placement="top"]:not([placement-narrow]))) > dialog[data-vera-part="dialog"] {
        margin-block: 0 auto;
        border-start-start-radius: 0;
        border-start-end-radius: 0;
      }
    }
    :host > dialog[data-vera-part="dialog"] > [data-vera-part="handle"][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-dialog')) customElements.define('vera-dialog', VeraDialog);

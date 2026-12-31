/**
 * @vera-components/file-browser 0.2.2
 *
 * <vera-file-browser>: A file browser over a source the page gives.
 * How it looks is `static styles`, here. What it does is @vera-components/file-browser/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import '@vera-components/listbox/kit';
import '@vera-components/menu/kit';
import '@vera-components/tree/kit';
import { options, setup } from '@vera-components/file-browser/behavior';

export class VeraFileBrowser extends define({ ...options, shadow: false, register: false }, setup) {
  static styles = css`
    :where(:host [data-vera-part="dialog"]),
    :where(:host [data-vera-part="conflict"]) {
      padding: 1rem;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
    }
    :host [data-vera-part="empty"] {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
    }
    :where(:host [data-vera-part="message"]):where(:has(>button:not([hidden]))) {
      display: flex;
      gap: .5rem;
      align-items: center;
      margin-block: .5rem;
      padding: .25rem .5rem;
      border: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-radius: var(--vera-radius,8px);
    }
    :host {
      display: block;
      container-type: inline-size;
    }
    :host [data-vera-part="body"] {
      display: grid;
      grid-template-columns: minmax(10rem,1fr) minmax(0,3fr);
      gap: 1rem;
    }
    @container (width<36rem) {
      :host [data-vera-part="body"] {
        grid-template-columns: minmax(0,1fr);
      }
      :host [data-vera-part="folders"] {
        max-block-size: 12rem;
        overflow: auto;
      }
    }
    :where(:host [data-vera-part="dialog"]),
    :where(:host [data-vera-part="conflict"]) {
      margin: auto;
    }
    :host [data-vera-part="contents"] {
      min-inline-size: 0;
    }
    :where(:host [data-vera-part="tools"]) {
      display: flex;
      flex-wrap: wrap;
      gap: .5rem;
      align-items: center;
      margin-block: .5rem;
    }
    :host [data-vera-part="rows"] > ul {
      min-block-size: 12rem;
      max-block-size: 70vh;
    }
    :host [data-vera-part="empty"][hidden],
    :host [data-vera-part="undo"][hidden],
    :host [data-vera-part="dismiss"][hidden] {
      display: none;
    }
    :where(:host [data-vera-part="uploads"]) :where(ul) {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    :host [data-vera-part="uploads"] [hidden],
    :host [data-vera-part="upload"][hidden] {
      display: none;
    }
    :host [data-vera-part="folder"]:empty::before,
    :host [data-vera-part="file"]:empty::before {
      content: "";
      inline-size: 1.1em;
      block-size: 1.1em;
      background: currentColor;
      clip-path: polygon(0 10%,40% 10%,50% 25%,100% 25%,100% 90%,0 90%);
      forced-color-adjust: none;
      display: inline-block;
      opacity: .6;
      vertical-align: -.15em;
    }
    :host [data-vera-part="file"]:empty::before {
      clip-path: polygon(15% 0,60% 0,85% 25%,85% 100%,15% 100%);
    }
    :host [data-vera-part="thumbnail"] {
      inline-size: 2.5rem;
      block-size: 2.5rem;
      object-fit: cover;
      vertical-align: middle;
    }
    :host [layout="grid"] [data-vera-part="thumbnail"] {
      display: block;
      inline-size: 6rem;
      block-size: 6rem;
    }
    :host [data-vera-cut] {
      opacity: .5;
    }
    :where(:host [data-vera-part="contents"][data-vera-drop], :host [data-vera-part="rows"] [data-vera-drop]) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    :host [data-vera-part="message"]:has(>button:not([hidden]))[hidden]:not([hidden="until-found"]),
    :host([hidden]:not([hidden="until-found"])),
    :host [data-vera-part="body"][hidden]:not([hidden="until-found"]),
    :host [data-vera-part="tools"][hidden]:not([hidden="until-found"]),
    :host [layout="grid"] [data-vera-part="thumbnail"][hidden]:not([hidden="until-found"]) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-file-browser')) customElements.define('vera-file-browser', VeraFileBrowser);

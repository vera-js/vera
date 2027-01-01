/**
 * @vera-components/tree 0.2.7
 *
 * <vera-tree>: A tree view over your own nested lists, wired in place.
 * How it looks is `static styles`, here. What it does is @vera-components/tree/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { options, setup } from '@vera-components/tree/behavior';

export class VeraTree extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :where(:host) :where([data-vera-part="tree"]),
    :where(:host) :where([data-vera-part="tree"]) :where([role="group"]) {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    :where(:host) :where([data-vera-part="tree"]) :where([role="group"]) {
      padding-inline-start: 1.25em;
    }
    :where(:host) :where([data-vera-part="tree"]) :where([role="treeitem"]) {
      outline: none;
    }
    :where(:host) :where([data-vera-part="tree"]) :where([role="treeitem"]) > :where([data-vera-part="label"]) {
      display: flex;
      align-items: center;
      gap: .25em;
      padding: 2px 6px;
      border-radius: var(--vera-radius,8px);
      color: inherit;
      text-decoration: none;
      cursor: default;
    }
    :host [data-vera-part="tree"] [role="treeitem"] > [data-vera-part="label"][hidden] {
      display: none;
    }
    :where(:host) :where([data-vera-part="tree"]) :where([role="treeitem"]) > :where([data-vera-part="rename"]) {
      box-sizing: border-box;
      min-block-size: 24px;
      max-inline-size: calc(100% - 1.25em - 1px);
      margin: 0;
      margin-inline-start: calc(1.25em + 1px);
      padding: 1px 4px;
      border: 1px solid var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
    }
    :where(:host) :where([data-vera-part="tree"]) :where([role="treeitem"]) > :where([data-vera-part="rename"][aria-invalid="true"]) {
      border-color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host [data-vera-part="tree"] [role="treeitem"] > [data-vera-part="rename"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -1px;
    }
    :host [data-vera-part="tree"] [role="treeitem"] > [data-vera-part="label"]::before {
      content: "";
      flex: none;
      inline-size: 1em;
      text-align: center;
    }
    :host [data-vera-part="tree"] [role="treeitem"][aria-expanded] > [data-vera-part="label"]::before {
      block-size: 1em;
      background: currentColor;
      clip-path: polygon(30% 22%,78% 50%,30% 78%);
      transition: rotate 120ms ease;
    }
    :host [data-vera-part="tree"] [role="treeitem"][aria-expanded="true"] > [data-vera-part="label"]::before {
      rotate: 90deg;
    }
    :host(:dir(rtl)) [data-vera-part="tree"] [role="treeitem"][aria-expanded="false"] > [data-vera-part="label"]::before {
      rotate: 180deg;
    }
    :where(:host) :where([data-vera-part="tree"]) :where([role="treeitem"]):focus-visible > [data-vera-part="label"] {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    :host [data-vera-part="tree"] [role="treeitem"][aria-selected="true"] > [data-vera-part="label"],
    :host [data-vera-part="tree"] [role="treeitem"][aria-current="page"] > [data-vera-part="label"] {
      background: var(--vera-hover,light-dark(#f2f2f6,#202028));
      font-weight: 600;
    }
    :where(:host) :where([data-vera-part="tree"]) :where([role="treeitem"])[aria-busy="true"] > [data-vera-part="label"],
    :where(:host) :where([data-vera-part="tree"]) :where([role="treeitem"]) > :where([data-vera-cut] > [data-vera-part="label"]) {
      opacity: .6;
    }
    :where(:host) :where([data-vera-part="tree"]) :where([role="treeitem"]) > :where([data-vera-drop=""] > [data-vera-part="label"]),
    :host [data-vera-part="tree"][data-vera-drop=""] {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    :host [data-vera-part="tree"] [role="treeitem"][data-vera-drop="before"]::before {
      content: "";
      display: block;
      position: relative;
      block-size: 0;
      border-block-start: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      pointer-events: none;
      margin-block-end: -2px;
    }
    :host [data-vera-part="tree"] [role="treeitem"][data-vera-drop="after"]::after {
      content: "";
      display: block;
      position: relative;
      block-size: 0;
      border-block-start: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      pointer-events: none;
      margin-block-start: -2px;
    }
    :where(:host([data-vera-guides])) :where([data-vera-part="tree"]) :where([role="group"]) {
      margin-inline-start: .75em;
      padding-inline-start: .5em;
      border-inline-start: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
    }
    @media (prefers-reduced-motion: reduce) {
      :host [data-vera-part="tree"] [role="treeitem"] > [data-vera-part="label"]::before {
        transition: none;
      }
    }
    @media (forced-colors: active) {
      :host [data-vera-part="tree"] [role="treeitem"][aria-selected="true"] > [data-vera-part="label"] {
        forced-color-adjust: none;
        background: Highlight;
        color: HighlightText;
      }
      :host [data-vera-part="tree"] [role="treeitem"][aria-expanded] > [data-vera-part="label"]::before {
        forced-color-adjust: none;
      }
    }
    :host([selection="checkbox"]) [data-vera-part="tree"] [role="treeitem"][aria-checked] > [data-vera-part="rename"] {
      max-inline-size: calc(100% - 2.5em - 1px);
      margin-inline-start: calc(2.5em + 1px);
    }
  `;
}

if (!customElements.get('vera-tree')) customElements.define('vera-tree', VeraTree);

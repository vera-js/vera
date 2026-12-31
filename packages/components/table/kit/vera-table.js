/**
 * @vera-components/table 0.1.4
 *
 * <vera-table>: A look for your own <table> (zebra, density, borders, sticky header and first column, a scrolling wrapper, rows that stack where it is narrow), with sorting by a press on a header's button, row selection by your own checkboxes, rows that open to show their details, and, by entries of their own, columns resized by a handle and columns moved.
 * How it looks is `static styles`, here. What it does is @vera-components/table/behavior, and what stands in it is the page's own.
 * The same as a mark on an element of the page's: the package's own import.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
import { setup } from '@vera-components/table/behavior';

const options = { tag: 'vera-table', attributes: ['zebra', 'density', 'borders', 'sticky', 'stacked', 'sort'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraTable extends define({ ...options, shadow: false, register: false }, setup) {
  static dependencies = ['@verajs/core', '@verajs/styles'];

  static styles = css`
    :host {
      display: block;
      position: relative;
      overflow: auto;
      max-inline-size: 100%;
    }
    :host([stacked]) {
      container: vera-table/inline-size;
    }
    :host(:focus-visible) {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: -2px;
    }
    @media print {
      :host {
        overflow: visible;
      }
    }
    :host > table {
      isolation: isolate;
      border-collapse: separate;
      border-spacing: 0;
      inline-size: 100%;
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
    }
    :host > table > caption {
      padding-block: .5em;
      font-weight: 600;
      text-align: start;
    }
    :host > table > :is(thead, tbody, tfoot) > tr > :is(td, th) {
      padding: .5em .75em;
      border: 0 solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-block-end-width: 1px;
      text-align: start;
      vertical-align: top;
    }
    :host([density="compact"]) > table > :is(thead, tbody, tfoot) > tr > :is(td, th) {
      padding: .25em .5em;
    }
    :host([density="comfortable"]) > table > :is(thead, tbody, tfoot) > tr > :is(td, th) {
      padding: .75em 1em;
    }
    :host > table > thead > tr > th {
      vertical-align: bottom;
    }
    :host > table > :is(thead, tbody, tfoot) > tr > th,
    :host > table > tfoot > tr > td {
      font-weight: 600;
    }
    :host > table > :is(thead, tbody, tfoot) > tr > :is(td, th)[data-vera-numeric] {
      text-align: end;
      font-variant-numeric: tabular-nums;
    }
    :host(:where([borders="none"])) > table > :is(thead, tbody, tfoot) > tr > :is(td, th) {
      border-width: 0;
    }
    :host([borders="all"]) > table > :is(thead, tbody, tfoot) > tr > :is(td, th) {
      border-inline-end-width: 1px;
    }
    :host([borders="all"]) > table {
      border: 0 solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      border-block-start-width: 1px;
      border-inline-start-width: 1px;
    }
    :host([sticky]) > table > :is(thead, tbody, tfoot) > tr {
      background: var(--vera-surface,light-dark(#fff,#17171c));
    }
    :host([zebra]) > table > tbody > tr:where(:nth-child(even of :not([hidden], [data-vera-part="detail"]))) {
      background: linear-gradient(var(--vera-hover,light-dark(#f2f2f6,#202028)),var(--vera-hover,light-dark(#f2f2f6,#202028))) var(--vera-surface,light-dark(#fff,#17171c));
    }
    :host > table > tbody > tr:has([data-vera-part="row-check"]:checked) {
      background: color-mix(in srgb,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))) 12%,var(--vera-surface,light-dark(#fff,#17171c)));
    }
    :host(:where([sticky~="header"])) > table > thead {
      position: sticky;
      inset-block-start: 0;
      z-index: 2;
    }
    :host(:where([sticky~="header"])) > table > tbody :is(a, button, input, select, textarea, [tabindex]) {
      scroll-margin-block-start: 3.5em;
    }
    :host(:where([sticky~="column"])) > table > :is(thead, tbody, tfoot) > tr > :is(td, th):where(:nth-child(1 of :not([hidden]))) {
      position: sticky;
      inset-inline-start: 0;
      z-index: 1;
      border-inline-end-width: 1px;
      background: inherit;
    }
    :host > table > thead > tr > th [data-vera-part="sort"],
    :host > table > tbody > tr [data-vera-part="expand"] {
      display: inline-flex;
      align-items: center;
      gap: .375em;
      box-sizing: border-box;
      min-inline-size: 24px;
      min-block-size: 24px;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      text-align: inherit;
      text-decoration: none;
      cursor: pointer;
    }
    :host > table > thead > tr > th [data-vera-part="sort"]:hover,
    :host > table > tbody > tr [data-vera-part="expand"]:hover {
      text-decoration: underline;
      text-underline-offset: .2em;
    }
    :host > table > thead > tr > th [data-vera-part="sort"]:focus-visible,
    :host > table > tbody > tr [data-vera-part="expand"]:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host > table > thead > tr > th [data-vera-part="sort"]:is(:disabled, [aria-disabled="true"]),
    :host > table > tbody > tr [data-vera-part="expand"]:is(:disabled, [aria-disabled="true"]) {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      text-decoration: none;
      cursor: default;
    }
    :host > table > thead > tr > th [data-vera-part="sort"]::after {
      flex: none;
      content: "";
      block-size: .9em;
      background: currentColor;
      clip-path: polygon(50% 0,100% 42%,50% 42%,50% 58%,100% 58%,50% 100%,0 58%,50% 58%,50% 42%,0 42%);
      forced-color-adjust: none;
      inline-size: .45em;
      opacity: .6;
    }
    :host > table > thead > tr > th[aria-sort="ascending"] [data-vera-part="sort"]::after {
      background: linear-gradient(currentColor 50%,transparent 0);
      opacity: 1;
    }
    :host > table > thead > tr > th[aria-sort="descending"] [data-vera-part="sort"]::after {
      background: linear-gradient(transparent 50%,currentColor 0);
      opacity: 1;
    }
    :host > table > tbody > tr [data-vera-part="expand"]::before {
      content: "+";
      content: "+" / "";
      flex: none;
      inline-size: 1em;
      text-align: center;
    }
    :host > table > tbody > tr [data-vera-part="expand"]:where([aria-expanded="true"])::before {
      content: "–";
      content: "–" / "";
    }
    @media (forced-colors: active) {
      :host > table > :is(thead, tbody, tfoot) > tr > :is(td, th) {
        border-color: CanvasText;
        border-block-end-width: 1px;
      }
      :host > table > thead > tr > th [data-vera-part="sort"]:is(:disabled, [aria-disabled="true"]),
      :host > table > tbody > tr [data-vera-part="expand"]:is(:disabled, [aria-disabled="true"]) {
        color: GrayText;
      }
    }
    @container vera-table (inline-size<30em) {
      :host([stacked]) > table[role="table"]:not(:has(>*>tr:not([role]), >*>tr>:not([role]))):not([hidden]),
      :host([stacked]) > table[role="table"]:not(:has(>*>tr:not([role]), >*>tr>:not([role]))) > :is(caption, thead, tbody, tfoot):not([hidden]),
      :host([stacked]) > table[role="table"]:not(:has(>*>tr:not([role]), >*>tr>:not([role]))) > :is(thead, tbody, tfoot) > tr:not([hidden]),
      :host([stacked]) > table[role="table"]:not(:has(>*>tr:not([role]), >*>tr>:not([role]))) > :is(thead, tbody, tfoot) > tr > :is(td, th):not([hidden]) {
        display: block;
      }
      :host([stacked]) > table[role="table"]:not(:has(>*>tr:not([role]), >*>tr>:not([role]))) {
        max-inline-size: 100%;
        border-width: 0;
      }
      :host([stacked]) > table[role="table"]:not(:has(>*>tr:not([role]), >*>tr>:not([role]))) > :is(tbody, tfoot) > tr {
        padding-block: .5em;
        border-block-end: 1px solid var(--vera-border,light-dark(#e4e4ea,#2e2e37));
      }
      :host([stacked]) > table[role="table"]:not(:has(>*>tr:not([role]), >*>tr>:not([role]))) > :is(thead, tbody, tfoot) > tr > :is(td, th) {
        position: static;
        padding: .25em .75em;
        border-width: 0;
        text-align: start;
      }
      :host([stacked]) > table[role="table"]:not(:has(>*>tr:not([role]), >*>tr>:not([role]))) > :is(thead, tbody, tfoot) > tr > :is(td, th)[data-vera-cell-label]::before {
        content: attr(data-vera-cell-label);
        content: attr(data-vera-cell-label) / "";
        display: block;
        color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
        font-size: .875em;
        font-weight: 400;
      }
      :host([stacked]) > table[role="table"]:not(:has(>*>tr:not([role]), >*>tr>:not([role]))) > thead > tr > :is(td, th):not([hidden]) {
        display: inline-block;
      }
      :host([stacked]) > table[role="table"]:not(:has(>*>tr:not([role]), >*>tr>:not([role]))) > thead > tr > :not(:has(a, button, input, select)) {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        padding: 0;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
    }
    @media print {
      :host > table > thead,
      :host > table > :is(thead, tbody, tfoot) > tr > :is(td, th):where(:nth-child(1 of :not([hidden]))) {
        position: static;
      }
      :host > table > :is(thead, tbody, tfoot) > tr {
        break-inside: avoid;
      }
      :host > table > thead > tr > th:not([aria-sort="ascending"], [aria-sort="descending"]) [data-vera-part="sort"]::after,
      :host > table > tbody > tr [data-vera-part="expand"]::before {
        content: none;
      }
    }
    :host > table :is([data-vera-part="sort"], [data-vera-part="expand"])[hidden]:not([hidden="until-found"]) {
      display: none;
    }
    @media (scripting: none) {
      :host > table > tbody > tr[data-vera-part="detail"][hidden] {
        display: table-row;
      }
      :host > table > tbody > tr [data-vera-part="expand"][type="button"] {
        display: none;
      }
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-table')) customElements.define('vera-table', VeraTable);

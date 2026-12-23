import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-pagination]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const paginationSurface = {
  description: 'A look for your own <nav> of page links, a form in it for the page size, and which pages to show.',
  attributes: [
    { name: 'data-vera-pagination', on: 'the <nav>', description: 'Marks the <nav>. Its child is a list of links or buttons, and after it, if you like, a <form>. Give it a name.' },
    { name: 'aria-current', on: "the current page's link or button", values: ['page'], description: 'The current page: an edge and a heavier number.' },
    { name: 'data-vera-look', on: 'the <nav>', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [
    { name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." },
    { name: 'pages', description: 'pages(current, total, siblings = 1): the page numbers of a row, null where pages are left out. The row keeps one length once they no longer all fit.' },
    { name: 'pageHolding', description: 'pageHolding(current, from, to): the page that holds the first item of page current once a page holds to items instead of from.' },
    { name: 'pageFrom', description: 'pageFrom(typed, total): a typed page as one there is, from 1 to total, in any numerals; null for text that is no number.' },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-accent', '--vera-border-control', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;

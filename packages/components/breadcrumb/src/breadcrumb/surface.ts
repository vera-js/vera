import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-breadcrumb]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const breadcrumbSurface = {
  description: 'A look for your own <nav> and ordered list of links: where a page is in a site. The separators are drawn and never read.',
  attributes: [
    { name: 'data-vera-breadcrumb', on: 'the <nav>', description: 'Marks the <nav>, whose child is the list. Give it a name.' },
    { name: 'data-vera-divider', on: 'the <nav>', values: ['slash'], description: 'A slash between the links. Without it, a chevron that turns with the writing direction.' },
    { name: 'aria-current', on: 'the last link, or a <span> in its place', values: ['page'], description: 'The current page: heavier, and not underlined.' },
    { name: 'data-vera-look', on: 'the <nav>', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-radius'],
} as const satisfies AttributeSurface;

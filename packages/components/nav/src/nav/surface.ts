import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-nav]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const navSurface = {
  description: 'A look for your own navigation list, its groups native <details>. The links work, a group opens and the keyboard moves as the browser does it.',
  attributes: [
    { name: 'data-vera-nav', on: 'the <nav>', description: 'Marks the <nav>, whose child is the list. Give it a name when the page has more than one.' },
    { name: 'data-vera-orientation', on: 'the <nav>', values: ['horizontal'], description: 'A top bar of links.' },
    { name: 'aria-current', on: 'a link', description: '"page" on the link to this page, "true" on one to the section it is in. A closed group that holds it is marked too.' },
    { name: 'data-vera-look', on: 'the <nav>', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-accent', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius'],
} as const satisfies AttributeSurface;

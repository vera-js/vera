import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-toc]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const tocPlainSurface = {
  description: 'Your own links to the sections of the page, with the one on show marked.',
  attributes: [
    { name: 'data-vera-toc', on: 'a <nav> around the links', description: 'Marks the list. It only has to be there.' },
    { name: 'data-vera-look', on: 'the <nav>', values: ['none'], description: 'Drops the look; the current link is still marked. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [
    { on: 'the link of the section on show', attribute: 'aria-current', values: ['true'] },
  ],
  tokens: ['--vera-accent', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-radius'],
} as const satisfies AttributeSurface;

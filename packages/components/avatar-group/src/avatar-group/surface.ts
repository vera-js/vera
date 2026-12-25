import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-avatar-group]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const avatarGroupSurface = {
  description: "People's faces, overlapped, on the list you write: one face per item, each later one cut out of the one before it, so it is right on any background.",
  attributes: [
    { name: 'data-vera-avatar-group', on: 'the <ul> or <ol>', description: 'Marks the list. Keep role="list" and a name on it.' },
    { name: 'data-vera-shape', on: 'the list', values: ['rounded'], description: 'A straight cut, for faces that are not circles.' },
    { name: 'data-vera-look', on: 'the list', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-avatar-size', '--vera-border-control', '--vera-fg', '--vera-focus', '--vera-hover', '--vera-radius'],
} as const satisfies AttributeSurface;

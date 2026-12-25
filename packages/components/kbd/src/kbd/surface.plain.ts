import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-kbd]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const kbdPlainSurface = {
  description: "Your own <kbd> as a shortcut, spelled for the reader's keyboard.",
  attributes: [
    { name: 'data-vera-kbd', on: 'a <kbd>', description: 'Marks it. It only has to be there.' },
    { name: 'data-vera-keys', on: 'the <kbd>', description: 'The shortcut: key names with + between them ("Mod+K"). Without it the <kbd> keeps your words.' },
    { name: 'data-vera-platform', on: 'the <kbd>', values: ['apple', 'windows', 'other'], description: "Whose spelling. Without it, the reader's." },
    { name: 'data-vera-look', on: 'the <kbd>', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'spellKeys', entry: './plain', description: "A shortcut's keys, spelled for a platform." },
    { name: 'platformOf', entry: './plain', description: 'The platform a window is on.' },
  ],
  events: [],
  parts: [
    { name: 'key', description: 'Ours: the <kbd> of one key of several.' },
  ],
  states: [
    { on: 'a key drawn as a symbol', attribute: 'data-vera-word', values: ['(its word, spoken and never shown)'] },
  ],
  tokens: ['--vera-border', '--vera-radius'],
} as const satisfies AttributeSurface;

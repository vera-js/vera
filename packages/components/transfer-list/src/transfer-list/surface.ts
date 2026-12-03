import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-transfer-list>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const transferListSurface = {
  tag: 'vera-transfer-list',
  description:
    'An ordered choice, over your own list of checkboxes and your own second list: each ticked row has an entry there, and the order of the entries is what the form submits. It goes around a <vera-listbox> and a <vera-sortable-list>, or plain lists.',
  attributes: [
    { name: 'move-text', description: "The name of the default entry's handle. {item} is filled in, here and below. Default \"Move {item}\"." },
    { name: 'remove-text', description: "The name of the default entry's remove button. Default \"Remove {item}\"." },
    { name: 'added-message', description: 'Said when a row is ticked. {count} is how many are chosen. Empty says nothing.' },
    { name: 'removed-message', description: 'Said when one is taken away.' },
    { name: 'data-vera-look', description: '"none" on the host: no look, and the behavior stays.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [
    { name: 'chosen', description: 'Your <ul> or <ol> for the entries. Leave it empty.' },
    { name: 'entry', description: 'Your <template> holding the <li> an entry is made from. Optional.' },
    { name: 'label', description: "Where an entry's name goes." },
    { name: 'handle', description: "The default entry's handle, there where the list is inside a <vera-sortable-list>." },
    { name: 'remove', description: "An entry's <button> that unticks its row." },
    { name: 'empty', description: 'Your note, shown while nothing is chosen. Optional.' },
    { name: 'description', description: "Text in a row that is no part of its name. Optional." },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius'],
} as const satisfies ComponentSurface;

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
    { name: 'max', description: 'The most that can be chosen. At that many the other rows cannot be ticked and a press on one says why. What is already chosen past it stays. Check on the server too.' },
    { name: 'move-text', description: "The name of the default entry's handle. {item} is filled in, here and below. Default \"Move {item}\"." },
    { name: 'remove-text', description: "The name of the default entry's remove button. Default \"Remove {item}\"." },
    { name: 'added-message', description: 'Said when a row is ticked. {count} is how many are chosen. Empty says nothing.' },
    { name: 'removed-message', description: 'Said when one is taken away.' },
    { name: 'all-added-message', description: 'Said once after choose-all. Default "All added, {count} chosen".' },
    { name: 'all-removed-message', description: 'Said once after remove-all. Default "All removed".' },
    { name: 'found-message', description: 'Said as either search narrows its list, {count} how many show. Default "{count} found".' },
    { name: 'limit-message', description: 'Said when the last one max allows is ticked, and at a press that asks for one more. {count} is max. Default "No more than {count} can be chosen".' },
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
    { name: 'handle', description: "The default entry's handle, there where a custom element is around the list, such as <vera-sortable-list>." },
    { name: 'remove', description: "An entry's <button> that unticks its row." },
    { name: 'search', description: 'Your <input type="search">: rows whose name does not hold it are hidden, case and accents aside. Optional.' },
    { name: 'search-chosen', description: 'Your <input type="search"> over the chosen: entries whose name does not hold it are hidden, keep their place and are still submitted. Optional.' },
    { name: 'choose-all', description: 'Your <button hidden>, shown by the script: ticks every row that shows and is not disabled, up to max. Optional.' },
    { name: 'remove-all', description: 'Your <button hidden>, shown by the script: unticks every row chosen, hidden or not. Optional.' },
    { name: 'empty', description: 'Your note, shown while nothing is chosen. Optional.' },
    { name: 'limit', description: 'Your note, shown while no more can be chosen. Write it hidden. Optional.' },
    { name: 'description', description: "Text in a row that is no part of its name. Optional." },
  ],
  states: [
    { on: 'a checkbox that is not ticked, once max are', attribute: 'aria-disabled', values: ['true'] },
    { on: 'choose-all', attribute: 'aria-disabled', values: ['true'] },
    { on: 'remove-all', attribute: 'aria-disabled', values: ['true'] },
  ],
  markup: [
    { on: 'a checkbox', name: 'data-place', description: 'Its place among the chosen as the page is served, a number.' },
    { on: 'a row', name: 'data-vera-label', description: "The row's name, where its checkbox's label is not it." },
  ],
  customStates: [],
  tokens: ['--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius'],
} as const satisfies ComponentSurface;

import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-sortable-list>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const sortableListSurface = {
  tag: 'vera-sortable-list',
  description:
    'A list the user puts in order, over your own <ul> or <ol>, wired in place. Drag by a handle, tap the handle and then the place, or use the keys; buttons that move one step also work with no script. The order of the items is the only state, so the fields inside them submit in it.',
  attributes: [
    { name: 'lifted-message', description: 'Said when an item is picked up without a drag. {item}, {position} and {count} are filled in, here and below. Empty says nothing.' },
    { name: 'moved-message', description: 'Said as a picked-up item moves.' },
    { name: 'dropped-message', description: 'Said when an item is in its new place.' },
    { name: 'canceled-message', description: 'Said when an item went back.' },
    { name: 'data-vera-look', description: '"none" on the host: no look, and the behavior stays.' },
  ],
  properties: [],
  events: [
    {
      name: 'beforesortablechange',
      detail: "{ item: HTMLElement, from: number, to: number, reason: 'pointer' | 'keyboard' }",
      description: 'Before the item moves in the DOM, bubbling and cancelable. Cancel it to refuse, or to move your own data and let your framework render the list.',
    },
    {
      name: 'sortablechange',
      detail: "{ item: HTMLElement, from: number, to: number, reason: 'pointer' | 'keyboard' }",
      description: 'After the element moved the item, bubbling. Not fired when the first was canceled.',
    },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'handle', description: "Your <button> that starts a drag, and picks the item up and drops it on a press. One in each item that can move." },
    { name: 'earlier', description: 'Your <button> that moves its item one place up. Optional.' },
    { name: 'later', description: 'Your <button> that moves its item one place down. Optional.' },
  ],
  states: [
    { on: 'host', attribute: 'data-vera-sorting', values: ['pointer', 'keyboard'] },
    { on: 'the item being moved, your <li>', attribute: 'data-vera-lifted', values: ['(present while it is held)'] },
  ],
  markup: [
    { on: 'an item', name: 'data-vera-label', description: "The item's name, where its text is not it." },
  ],
  customStates: [],
  tokens: ['--vera-border', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies ComponentSurface;

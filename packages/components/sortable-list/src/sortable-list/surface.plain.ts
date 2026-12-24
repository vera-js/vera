import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-sortable-list]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const sortableListPlainSurface = {
  description: 'Your own list, put in another order by a drag, by keys or by buttons, each move told to a screen reader.',
  attributes: [
    { name: 'data-vera-sortable-list', on: 'a <ul> or an <ol>', description: 'Marks the list. It only has to be there.' },
    { name: 'data-vera-lifted-message', on: 'the list', description: 'Said when an item is picked up without a drag: any text, with {item}, {position} and {count} filled in, here and below; empty says nothing. Without it, words in English.' },
    { name: 'data-vera-moved-message', on: 'the list', description: 'Said as a picked-up item moves: any text. Without it, words in English.' },
    { name: 'data-vera-dropped-message', on: 'the list', description: 'Said when an item is in its new place: any text. Without it, words in English.' },
    { name: 'data-vera-canceled-message', on: 'the list', description: 'Said when an item went back: any text. Without it, words in English.' },
    { name: 'data-vera-label', on: 'an item', description: 'Its name in what is said: any text. Without it, its own text.' },
    { name: 'data-vera-look', on: 'the list', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [
    { name: 'beforesortablechange', detail: "{ item: HTMLElement, from: number, to: number, reason: 'pointer' | 'keyboard' }", description: 'Before the item moves in the DOM, bubbling and cancelable. Cancel it to refuse, or to move your own data and let your framework render the list.' },
    { name: 'sortablechange', detail: "{ item: HTMLElement, from: number, to: number, reason: 'pointer' | 'keyboard' }", description: 'After the element moved the item, bubbling. Not fired when the first was canceled.' },
  ],
  parts: [
    { name: 'handle', description: 'Your <button> that starts a drag, and picks the item up and drops it on a press. One in each item that can move.' },
    { name: 'earlier', description: 'Your <button> that moves its item one place up. Optional.' },
    { name: 'later', description: 'Your <button> that moves its item one place down. Optional.' },
    { name: 'empty', description: 'Yours: an <li> to show in an empty list. It is no item, and is not moved.' },
  ],
  states: [
    { on: 'the list, while an item moves', attribute: 'data-vera-sorting', values: ['pointer', 'keyboard'] },
    { on: 'the item being moved', attribute: 'data-vera-lifted', values: ['(present while it is held)'] },
  ],
  tokens: ['--vera-border', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies AttributeSurface;

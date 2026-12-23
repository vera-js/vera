import type { ComponentSurface } from '@verajs/shared-types';

const DETAIL = "{ item: HTMLElement, from: { list: Element, index: number }, to: { list: Element, index: number }, reason: 'pointer' | 'keyboard' }";

/**
 * **<vera-kanban>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const kanbanSurface = {
  tag: 'vera-kanban',
  description: "Columns of cards, put in order and moved from one column to another by their user, over the author's own headings and lists.",
  attributes: [
    { name: 'lifted-message', description: 'Said when a card is picked up without a drag. {item}, {column}, {position} and {count} are filled in, here and below. Empty says nothing.' },
    { name: 'moved-message', description: 'Said as a picked-up card moves.' },
    { name: 'dropped-message', description: 'Said when a card is in its new place.' },
    { name: 'canceled-message', description: 'Said when a card went back.' },
    { name: 'refused-message', description: 'Said when a card was let go over a column that takes none, and went back.' },
    { name: 'over-message', description: 'Said after the move that leaves a column over its limit. {column} and {limit} are filled in.' },
    { name: 'data-vera-look', description: '"none" on the host: no look, and the behavior stays.' },
  ],
  properties: [],
  events: [
    { name: 'beforekanbanchange', detail: DETAIL, description: 'Before the card moves in the DOM, bubbling and cancelable. Cancel it to refuse, or to move your own data and let your framework render the board.' },
    { name: 'kanbanchange', detail: DETAIL, description: 'After the element moved the card, bubbling. Not fired when the first was canceled.' },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'handle', description: 'Your <button> that starts a drag, and picks the card up and drops it on a press. One in each card that can move.' },
    { name: 'empty', description: 'Your <li> that says a column has no card. Shown only then. Optional.' },
  ],
  states: [
    { on: 'host', attribute: 'data-vera-sorting', values: ['pointer', 'keyboard'] },
    { on: 'the card being moved, your <li>', attribute: 'data-vera-lifted', values: ['(present while it is held)'] },
    { on: "a column's list", attribute: 'data-vera-over', values: ['(present while it has more cards than its data-limit)'] },
  ],
  markup: [
    { on: 'a <ul> or <ol>', name: 'data-column', description: 'The list is a column; its value is the key the events say.' },
    { on: 'a column', name: 'data-limit', description: 'The most cards it takes, a whole number. Over it the list is marked, and nothing is refused.' },
    { on: 'a column', name: 'data-closed', description: 'It takes no card from another column.' },
    { on: 'a card', name: 'data-vera-label', description: "The card's name, where its text is not it." },
  ],
  customStates: [],
  tokens: ['--vera-border', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies ComponentSurface;

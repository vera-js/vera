import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-menu]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const menuPlainSurface = {
  description: 'Your own popover of buttons and links as a menu, opened by your button or as the context menu of any number of elements.',
  attributes: [
    { name: 'data-vera-menu', on: 'a <div popover> around the items', description: 'Marks the menu. It only has to be there.' },
    { name: 'data-vera-context-menu', on: 'any element', description: `The id of the menu that is its context menu. Empty, or "false": the browser's own, in one inside another. Without it, the one of the element around it, or the browser's.` },
    { name: 'data-vera-keep-open', on: 'an item', description: 'The menu stays open when it is chosen. It only has to be there. Without it, the menu closes.' },
    { name: 'data-vera-placement', on: 'a menu inside another', values: ['inline-end', 'inline-start', 'block-end', 'block-start'], description: 'Where it opens: beside its item, or always under or over it. Without it, inline-end is written for you.' },
    { name: 'data-vera-keys', on: 'an item', description: 'A shortcut shown beside it, to be seen: any text. Without it, none.' },
    { name: 'data-vera-look', on: 'the menu', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'show', entry: './plain', description: 'Opens a menu, with the focus on its first item, its last or on itself, at the button or target given.' },
  ],
  events: [
    { name: 'beforemenuopen', detail: '{ target: Element | null }', description: "Bubbling and cancelable, before the menu shows: set its items here. target is the element whose context menu it is, null for a button's. Canceling keeps it closed." },
    { name: 'menuaction', detail: "{ item: Element, value: string, checked: boolean | null, reason: 'pointer' | 'keyboard', target: Element | null }", description: "Bubbling and cancelable, fired after the item's own click. value is the item's value attribute, else its text; checked is a checkbox or radio item's state after the choice. target is as in beforemenuopen. Canceling keeps the menu open; it cannot undo the click." },
  ],
  parts: [],
  states: [
    { on: 'the button that opened it, while it is open', attribute: 'data-vera-expanded', values: [''] },
    { on: 'an item with role="menuitemcheckbox" or "menuitemradio"', attribute: 'aria-checked', values: ['true', 'false'] },
  ],
  tokens: ['--vera-border', '--vera-radius', '--vera-surface', '--vera-fg', '--vera-fg-muted', '--vera-hover', '--vera-shadow'],
} as const satisfies AttributeSurface;

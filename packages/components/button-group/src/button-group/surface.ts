import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-button-group]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const buttonGroupSurface = {
  description: 'Buttons that belong together, attached, on the role="group" you write. With data-vera-toggles a press flips each one that has aria-pressed.',
  attributes: [
    { name: 'data-vera-button-group', on: 'the role="group"', description: 'Marks the group. Its buttons are its children, or the only step below one (<vera-button>, a <vera-menu>). Give it a name.' },
    { name: 'data-vera-orientation', on: 'the group', values: ['vertical'], description: 'Stacks the buttons.' },
    { name: 'data-vera-toggles', on: 'the group', description: 'Present: a press flips a button that has aria-pressed. Leave it out where your framework writes aria-pressed from its own state.' },
    { name: 'aria-pressed', on: 'a button', description: 'Written by you as "true" or "false", and by a press under data-vera-toggles. A pressed one is drawn over its neighbors.' },
    { name: 'aria-disabled', on: 'a button', values: ['true'], description: 'A press on it flips nothing.' },
    { name: 'data-vera-look', on: 'the group', values: ['none'], description: 'Drops the look. data-vera-toggles still works.' },
  ],
  functions: [{ name: 'adopt', description: 'Adopts the look into a shadow root and listens there for a press, once. The document has both from the import.' }],
  events: [
    { name: 'beforebuttongrouptoggle', detail: '{ on: boolean }', description: 'On the button, bubbling and cancelable, before a press flips it. Canceled, it stays as it was.' },
    { name: 'buttongrouptoggle', detail: '{ on: boolean }', description: 'On the button, bubbling, once it is flipped.' },
  ],
  parts: [],
  states: [],
  tokens: ['--vera-accent'],
} as const satisfies AttributeSurface;

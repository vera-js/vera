import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-input]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const inputPlainSurface = {
  description: 'Your own text field, in a box of yours with what stands beside it: a clear button, a button that shows a password, a caps lock hint, the key that goes to it.',
  attributes: [
    { name: 'data-vera-input', on: 'an <input>, or a <textarea>', values: ['sm', 'md', 'lg'], description: "Marks the field. Its value is the size where it stands alone; without one, the page's own text size (md)." },
    { name: 'data-vera-input-box', on: 'an element of yours around the field and its parts', values: ['sm', 'md', 'lg'], description: "The field and its parts are drawn as one. Its value is the size; without one, the page's own text size (md). Without the mark the field stands alone." },
    { name: 'data-vera-shortcut', on: 'the field', description: 'A key that goes to it: "/", or names with + between them ("Mod+K"). Without it, none.' },
    { name: 'data-vera-look', on: 'the box, or the field', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'adopt', entry: './plain-stepper', description: 'The same, for the two steps of a number.' },
  ],
  events: [],
  parts: [
    { name: 'clear', description: 'Your button: it empties the field, and shows while there is something to clear.' },
    { name: 'reveal', description: 'Your button: it shows a password and hides it again.' },
    { name: 'loading', description: 'Yours: seen while the field is aria-busy.' },
    { name: 'caps-lock', description: 'Yours: seen, and said once, while Caps Lock is on.' },
    { name: 'shortcut', description: 'Your <kbd> that shows the key.' },
    { name: 'stepper', description: 'Yours, with ./plain-stepper: around the two steps of a number.' },
    { name: 'step-down', description: 'Yours: a step down, repeated while it is held.' },
    { name: 'step-up', description: 'Yours: a step up, repeated while it is held.' },
  ],
  states: [
    { on: 'the reveal button', attribute: 'aria-pressed', values: ['true', 'false'] },
    { on: 'a step that goes no further', attribute: 'data-limit', values: [''] },
  ],
  tokens: ['--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;

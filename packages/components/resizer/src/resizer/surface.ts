import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-resizer]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const resizerSurface = {
  description: 'A bar you write between two elements, which resizes one of them, by a drag or the keys. The bounds are that element\'s own min-width and max-width (or heights).',
  attributes: [
    { name: 'data-vera-resizer', on: 'the bar', description: 'Marks the bar: an element with role="separator", tabindex="0", aria-orientation, aria-valuenow and a name.' },
    { name: 'aria-controls', on: 'the bar', description: 'The id of the element it resizes. Without it, the one before the bar.' },
    { name: 'aria-orientation', on: 'the bar', values: ['vertical'], description: "The line's own: \"vertical\" stands between left and right and changes the width. \"horizontal\", a separator's default, changes the height." },
    { name: 'data-vera-collapsible', on: 'the bar', description: 'Present: a drag past half the minimum collapses the element too. Enter collapses it with or without this.' },
    { name: 'data-vera-step-sizes', on: 'the bar, or anything around it', description: 'Two whole numbers, "16 64": the pixels an arrow moves the bar, and with Shift. Default 10 and 50.' },
    { name: 'data-vera-value-text', on: 'the bar', description: 'How the size is said, with {count}. Default "{count} pixels". Add -one, -few, -other and so on for the plural forms of the language.' },
    { name: 'data-vera-collapsed-text', on: 'the bar', description: 'What is said of a collapsed element. Default "Collapsed".' },
    { name: 'data-vera-collapsed', on: 'the resized element', description: 'Collapsed, together with hidden. Written, and served by you to start that way.' },
    { name: 'aria-disabled', on: 'the bar', values: ['true'], description: 'The bar does nothing.' },
    { name: 'data-vera-look', on: 'the bar, or anything around it', values: ['none'], description: 'Drops the look and leaves the cursor.' },
  ],
  functions: [{ name: 'adopt', description: 'Adopts the look into a shadow root and listens there for bars, once. The document has both from the import.' }],
  events: [
    {
      name: 'resizerresize',
      detail: "{ size: number, collapsed: boolean, reason: 'pointer' | 'keyboard' | 'find' }",
      description: 'On the bar, bubbling, once for each drag, key or double click that changed something, and when find-in-page opens the element. The size is in whole pixels, 0 while collapsed.',
    },
  ],
  parts: [],
  states: [{ on: 'the resized element', attribute: 'data-vera-collapsed', values: [''] }],
  tokens: ['--vera-border', '--vera-focus'],
} as const satisfies AttributeSurface;

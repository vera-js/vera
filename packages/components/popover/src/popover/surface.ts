import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-popover]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const popoverSurface = {
  description: 'A place and a look for the popover you write. The platform opens it, closes it on Escape or a press outside, and stacks a nested one.',
  attributes: [
    { name: 'data-vera-popover', on: 'the popover', description: 'Marks the popover. Give it an id, which its place needs, and a name.' },
    { name: 'popover', on: 'the popover', description: "The platform's own. A button in the same tree opens it, by popovertarget or commandfor." },
    { name: 'data-vera-placement', on: 'the popover', values: ['block-start', 'inline-start', 'inline-end'], description: "The side it opens on; below the button without it, from the button's start. It flips when there is no room." },
    { name: 'data-vera-look', on: 'the popover, or anything around it', values: ['none'], description: 'Drops the look and keeps the placement.' },
  ],
  functions: [{ name: 'adopt', description: 'Adopts the look into a shadow root and listens there, once. The document has both from the import.' }],
  events: [],
  parts: [{ name: 'point', description: 'An empty aria-hidden node the popover is placed by where an ancestor is transformed, made then.' }],
  states: [],
  tokens: ['--vera-border', '--vera-fg', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies AttributeSurface;

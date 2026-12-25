import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-button-group]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const buttonGroupDemo = {
  ask: 'Do the buttons read as one control, with no double line between them? Tab through: each focus ring is whole. Press the formats: any number can be on.',
  states: [
    { title: 'Attached', markup: '<div role="group" aria-label="Page" data-vera-button-group><button type="button">Back</button><button type="button">Today</button><button type="button">Next</button></div>' },
    {
      title: 'Toggles',
      note: 'The last one is off limits, and a press leaves it as it is',
      markup:
        '<div role="group" aria-label="Format" data-vera-button-group data-vera-toggles><button type="button" aria-pressed="true">Bold</button><button type="button" aria-pressed="false">Italic</button><button type="button" aria-pressed="false" aria-disabled="true">Underline</button></div>',
    },
    { title: 'Stacked', markup: '<div role="group" aria-label="Zoom" data-vera-button-group data-vera-orientation="vertical"><button type="button">Zoom in</button><button type="button">Zoom out</button></div>' },
    { title: 'Our look dropped', markup: '<div role="group" aria-label="Page, unstyled" data-vera-button-group data-vera-look="none"><button type="button">Back</button><button type="button">Next</button></div>' },
  ],
} as const satisfies ComponentDemo;

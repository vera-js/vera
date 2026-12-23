import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-separator]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const separatorDemo = {
  ask: 'Is the line quiet, and still there in the dark? Do the words sit in the middle of theirs?',
  states: [
    { title: 'Across', markup: '<div style="inline-size:100%"><p>Signed in as Ada</p><hr data-vera-separator><p>Sign out</p></div>' },
    { title: 'Up a line', markup: '<p>Docs <span data-vera-separator="vertical" role="none"></span> Blog <span data-vera-separator="vertical" role="none"></span> About</p>' },
    { title: 'With words', markup: '<div style="inline-size:100%"><div data-vera-separator role="separator">or</div></div>' },
    { title: 'Our look dropped', note: "The browser's own line", markup: '<div style="inline-size:100%"><hr data-vera-separator data-vera-look="none"></div>' },
  ],
} as const satisfies ComponentDemo;

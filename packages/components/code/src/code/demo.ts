import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-code]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const codeDemo = {
  ask: 'Does code in a line sit well with the words beside it? Does a long line in a block scroll, and not widen the page?',
  states: [
    { title: 'In a line', markup: '<p>Call <code data-vera-code>adopt(root)</code> once for a shadow root.</p>' },
    {
      title: 'A block',
      note: 'It scrolls, so it can take the focus and has a name',
      markup: `<pre data-vera-code tabindex="0" role="region" aria-label="Example"><code>import '@vera-components/code';

document.body.append(note); // a long line scrolls sideways, inside the block, and never widens the page around it</code></pre>`,
    },
    {
      title: 'Everywhere in a box of prose',
      markup: '<article data-vera-code><p>Run <code>npm test</code>. It prints <samp>ok</samp>:</p><pre>npm test\nok</pre></article>',
    },
    { title: 'Our look dropped', markup: '<p>Call <code data-vera-code data-vera-look="none">adopt(root)</code> once.</p>' },
  ],
} as const satisfies ComponentDemo;

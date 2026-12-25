import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-timeline]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const timelineDemo = {
  ask: 'Are done, now, wrong and still to come told apart without the color? Does the line run from sign to sign, and stop at the last?',
  states: [
    {
      title: 'An order on its way',
      markup:
        '<ol data-vera-timeline role="list" aria-label="Order 1042"><li data-vera-status="complete"><time datetime="2026-11-28">28 November</time><p>Ordered (done)</p></li><li aria-current="true"><time datetime="2026-11-30">30 November</time><p>With the courier</p></li><li><p>Delivered</p></li></ol>',
    },
    {
      title: 'One that went wrong',
      markup:
        '<ol data-vera-timeline role="list" aria-label="Order 1043"><li data-vera-status="complete"><p>Ordered (done)</p></li><li data-vera-status="error"><p>Returned to us (error): no one at home</p></li></ol>',
    },
    {
      title: 'On both sides',
      note: 'One column where the list is narrower than 40em',
      markup:
        '<ol data-vera-timeline data-vera-align="alternate" role="list" aria-label="A short history" style="inline-size:100%"><li data-vera-status="complete"><p>1843: the first notes (done)</p></li><li data-vera-status="complete"><p>1952: the first compiler (done)</p></li><li aria-current="true"><p>Today</p></li></ol>',
    },
    { title: 'Our look dropped', markup: '<ol data-vera-timeline data-vera-look="none" aria-label="Order, unstyled"><li>Ordered</li><li aria-current="true">With the courier</li></ol>' },
  ],
} as const satisfies ComponentDemo;

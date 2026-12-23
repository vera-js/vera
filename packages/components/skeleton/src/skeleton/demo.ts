import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-skeleton]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const skeletonDemo = {
  ask: 'Does it read as something on its way, and not as content? With reduced motion asked for, it stands still.',
  states: [
    {
      title: 'A post on its way',
      markup:
        '<article aria-busy="true" style="inline-size:100%"><div aria-hidden="true"><span data-vera-skeleton="circle"></span><p><span data-vera-skeleton="text" style="--vera-skeleton-width:12em"></span></p><div data-vera-skeleton style="block-size:5em"></div></div></article>',
    },
    { title: 'Sized by token', markup: '<span data-vera-skeleton="circle" aria-hidden="true" style="--vera-skeleton-size:4em"></span> <span data-vera-skeleton="text" aria-hidden="true"></span>' },
    { title: "Around the real content's shape", markup: '<div data-vera-skeleton aria-hidden="true"><h3>A title of this length</h3><p>And two lines of text, which keep their room.</p></div>' },
    { title: 'Our look dropped', markup: '<div data-vera-skeleton data-vera-look="none" aria-hidden="true">Loading</div>' },
  ],
} as const satisfies ComponentDemo;

import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-hover-card]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const hoverCardDemo = {
  ask: 'Rest the pointer on a link, then cross into the card: it stays. Tab to a link and wait. Escape closes it and leaves the focus on the link.',
  states: [
    {
      title: 'Below the link',
      markup: '<p>Written by <a href="#hover-card" data-vera-hover-card="demo-hover-ada">Ada Lovelace</a></p><div id="demo-hover-ada" popover="manual" data-vera-hover-card>Mathematician. <a href="#hover-card">Her notes</a></div>',
    },
    {
      title: 'On another side, at once',
      markup:
        '<a href="#hover-card" data-vera-hover-card="demo-hover-above">Above</a> <a href="#hover-card" data-vera-hover-card="demo-hover-before">Before</a> <a href="#hover-card" data-vera-hover-card="demo-hover-after">After</a><div id="demo-hover-above" popover="manual" data-vera-hover-card data-vera-placement="block-start" data-vera-delay="0">Above the link</div><div id="demo-hover-before" popover="manual" data-vera-hover-card data-vera-placement="inline-start" data-vera-delay="0">Before the link</div><div id="demo-hover-after" popover="manual" data-vera-hover-card data-vera-placement="inline-end" data-vera-delay="0">After the link</div>',
    },
    { title: 'Our look dropped', markup: '<a href="#hover-card" data-vera-hover-card="demo-hover-plain">Grace Hopper</a><div id="demo-hover-plain" popover="manual" data-vera-hover-card data-vera-look="none">Rear admiral, and a compiler.</div>' },
  ],
} as const satisfies ComponentDemo;

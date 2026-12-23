import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-empty-state]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const emptyStateDemo = {
  ask: 'Does it say what is empty and what to do next, at a glance? Is there room around it in a wide place, and not too much in a card?',
  states: [
    {
      title: 'With an icon and an action',
      markup:
        '<section data-vera-empty-state><span data-vera-part="icon" aria-hidden="true">✉</span><h3>No messages yet</h3><p>When someone writes to you, it shows up here.</p><div data-vera-part="actions"><button type="button">Write one</button></div></section>',
    },
    { title: 'Words alone', markup: '<section data-vera-empty-state><h3>Nothing found</h3><p>Try fewer words.</p></section>' },
    { title: 'In a card', note: "The card is @vera-components/card's", markup: '<div data-vera-card><div data-vera-empty-state><h4>No invoices</h4><p>The first one comes on 1 May.</p></div></div>' },
    { title: 'Our look dropped', markup: '<section data-vera-empty-state data-vera-look="none"><h3>No messages yet</h3><p>When someone writes to you, it shows up here.</p></section>' },
  ],
} as const satisfies ComponentDemo;

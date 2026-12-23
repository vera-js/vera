import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-disclosure]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const disclosureDemo = {
  ask: 'Open and close them. Is the whole row easy to press, and does the chevron say which way it goes? In the accordion, opening one closes the other.',
  states: [
    { title: 'One', markup: '<details data-vera-disclosure><summary>Advanced</summary><p>Settings most people never change.</p></details>' },
    { title: 'With an edge around it', markup: '<details data-vera-disclosure="box" open><summary>Shipping</summary><p>The next working day.</p></details>' },
    {
      title: 'An accordion, one open at a time',
      markup:
        '<div data-vera-accordion><details name="demo-disclosure-faq" open><summary>When does it ship?</summary><p>The next working day.</p></details><details name="demo-disclosure-faq"><summary>Can I send it back?</summary><p>For 30 days.</p></details></div>',
    },
    { title: 'Our look dropped', markup: '<details data-vera-disclosure data-vera-look="none"><summary>Advanced</summary><p>Settings most people never change.</p></details>' },
  ],
} as const satisfies ComponentDemo;

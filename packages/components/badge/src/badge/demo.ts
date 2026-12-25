import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-badge]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const badgeDemo = {
  ask: 'Are the five tones told apart in each variant, in light and dark? Does a badge sit in the middle of the line it is in?',
  states: [
    {
      title: 'Soft, each tone',
      markup:
        '<span data-vera-badge>Draft</span> <span data-vera-badge="accent">New</span> <span data-vera-badge="success">Paid</span> <span data-vera-badge="warning">Due soon</span> <span data-vera-badge="danger">Overdue</span>',
    },
    {
      title: 'Solid',
      markup:
        '<span data-vera-badge data-vera-appearance="filled">Draft</span> <span data-vera-badge="accent" data-vera-appearance="filled">New</span> <span data-vera-badge="success" data-vera-appearance="filled">Paid</span> <span data-vera-badge="warning" data-vera-appearance="filled">Due soon</span> <span data-vera-badge="danger" data-vera-appearance="filled">Overdue</span>',
    },
    {
      title: 'Outline',
      markup: '<span data-vera-badge data-vera-appearance="outlined">Draft</span> <span data-vera-badge="accent" data-vera-appearance="outlined">New</span> <span data-vera-badge="danger" data-vera-appearance="outlined">Overdue</span>',
    },
    { title: 'In a heading', note: 'It grows with the text around it', markup: '<h3>Invoices <span data-vera-badge="accent">12</span></h3>' },
    { title: 'A hue of your own', markup: '<span data-vera-badge style="--vera-badge-color:#0a7c86">documentation</span>' },
    { title: 'Our look dropped', markup: '<span data-vera-badge="success" data-vera-look="none">Paid</span>' },
  ],
} as const satisfies ComponentDemo;

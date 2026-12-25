import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-steps]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const stepsDemo = {
  ask: 'Are done, current, wrong and still to come told apart without the color? Do the lines meet the markers, across and down?',
  states: [
    {
      title: 'Across',
      markup:
        '<ol data-vera-steps role="list" aria-label="Checkout" style="inline-size:100%"><li data-vera-status="complete"><a href="#steps">Cart</a> <span data-vera-part="note">Done</span></li><li aria-current="step">Address</li><li>Payment <span data-vera-part="note">Optional</span></li></ol>',
    },
    {
      title: 'Down, one step wrong',
      markup:
        '<ol data-vera-steps data-vera-orientation="vertical" role="list" aria-label="Order"><li data-vera-status="complete">Address <span data-vera-part="note">Done</span></li><li data-vera-status="error"><a href="#steps" aria-current="step">Payment</a> <span data-vera-part="note">Card declined</span></li><li>Review</li></ol>',
    },
    { title: 'Our look dropped', markup: '<ol data-vera-steps data-vera-look="none" aria-label="Checkout, unstyled"><li>Cart</li><li aria-current="step">Address</li></ol>' },
  ],
} as const satisfies ComponentDemo;

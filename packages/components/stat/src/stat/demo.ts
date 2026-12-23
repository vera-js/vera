import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-stat]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const statDemo = {
  ask: 'Is the value read first, and the change after it? Is up told from down without the color?',
  states: [
    {
      title: 'Three figures',
      markup:
        '<dl data-vera-stat style="inline-size:100%"><div><dt>Revenue</dt><dd>$48,200</dd><dd data-vera-part="change" data-vera-trend="up">+4.1% from May</dd></div><div><dt>Orders</dt><dd>1,310</dd><dd data-vera-part="change" data-vera-trend="down">−12% from May</dd></div><div><dt>Active users</dt><dd>3,204</dd><dd data-vera-part="change" data-vera-trend="flat">No change</dd></div></dl>',
    },
    { title: 'Where up is bad', markup: '<dl data-vera-stat data-vera-sense="inverse"><div><dt>Refunds</dt><dd>$1,310</dd><dd data-vera-part="change" data-vera-trend="up">+12% from May</dd></div></dl>' },
    { title: 'A value alone', markup: '<dl data-vera-stat><div><dt>Seats</dt><dd>40</dd></div></dl>' },
    { title: 'Our look dropped', markup: '<dl data-vera-stat data-vera-look="none"><div><dt>Revenue</dt><dd>$48,200</dd><dd data-vera-part="change" data-vera-trend="up">+4.1% from May</dd></div></dl>' },
  ],
} as const satisfies ComponentDemo;

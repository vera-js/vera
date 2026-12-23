import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-meter]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const meterDemo = {
  ask: 'Are good, middling and bad told apart, in light and dark? Is the track clear against the page when it is nearly empty?',
  states: [
    { title: 'A plain gauge', markup: '<label>Disk used <meter data-vera-meter value="0.8">80%</meter></label>' },
    {
      title: 'Judged by the browser',
      note: 'low, high and optimum say what is good',
      markup:
        '<label>Battery, full <meter data-vera-meter min="0" max="100" low="20" high="60" optimum="100" value="90">90%</meter></label> <label>Battery, half <meter data-vera-meter min="0" max="100" low="20" high="60" optimum="100" value="45">45%</meter></label> <label>Battery, low <meter data-vera-meter min="0" max="100" low="20" high="60" optimum="100" value="10">10%</meter></label>',
    },
    { title: 'Its width by token', markup: '<label>Seats taken <meter data-vera-meter style="--vera-meter-width:16em" max="40" value="4">4 of 40</meter></label>' },
    { title: 'Our look dropped', markup: '<label>Disk used <meter data-vera-meter data-vera-look="none" value="0.8">80%</meter></label>' },
  ],
} as const satisfies ComponentDemo;

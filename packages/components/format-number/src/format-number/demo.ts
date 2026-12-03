import type { ComponentDemo } from '@verajs/shared-types';

const PRICE = '<data value="-1234.5">-1234.5</data>';

/**
 * **<vera-format-number>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const formatNumberDemo = {
  ask: 'Does each number read as its language writes it?',
  states: [
    { title: 'A number', markup: '<vera-format-number><data value="1234567.891">1234567.891</data></vera-format-number>' },
    { title: 'Money', markup: `<vera-format-number currency="USD" currency-sign="accounting">${PRICE}</vera-format-number> <vera-format-number currency="EUR" currency-display="name">${PRICE}</vera-format-number>` },
    { title: 'Money, in German', markup: `<p lang="de"><vera-format-number currency="EUR">${PRICE}</vera-format-number></p>` },
    { title: 'A unit', markup: '<vera-format-number unit="kilometer-per-hour" unit-display="long"><data value="88">88 km/h</data></vera-format-number>' },
    { title: 'A change, as a percentage', markup: '<vera-format-number percent sign-display="exceptZero" minimum-fraction-digits="1"><data value="0.042">+4.2%</data></vera-format-number>' },
    { title: 'Compact', markup: '<vera-format-number notation="compact" compact-display="long" maximum-significant-digits="2"><data value="1234567">1234567</data></vera-format-number>' },
    { title: 'Rounded', markup: '<vera-format-number maximum-fraction-digits="0"><data value="1234.56">1234.56</data></vera-format-number>' },
  ],
} as const satisfies ComponentDemo;

import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-rating>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const ratingDemo = {
  ask: 'Is the share of the last star right at a glance? Does an empty star read as empty without its color?',
  states: [
    { title: 'An average', markup: '<vera-rating value="3.7">3.7 out of 5</vera-rating>' },
    { title: 'Half a star, none, all', markup: '<vera-rating value="3.5">3.5</vera-rating> <vera-rating value="0">0</vera-rating> <vera-rating value="5">5</vera-rating>' },
    { title: 'Out of 10, right to left', markup: '<div dir="rtl"><vera-rating value="6.4" max="10">6.4</vera-rating></div>' },
    { title: 'Another glyph, larger', markup: '<vera-rating value="2" style="font-size:2em;--vera-rating-glyph:circle(45%)">2 of 5</vera-rating>' },
    { title: 'Unstyled', markup: '<vera-rating value="3" data-vera-look="none">3 out of 5</vera-rating>' },
  ],
} as const satisfies ComponentDemo;

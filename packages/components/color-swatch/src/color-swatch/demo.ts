import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-color-swatch]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const colorSwatchDemo = {
  ask: 'Is the chosen one clear on every color, a pale one too? Is the line across a disabled one clear, and its color still true?',
  states: [
    {
      title: 'Buttons',
      markup:
        '<button type="button" data-vera-color-swatch style="--vera-color-swatch-color:coral" aria-label="Coral" aria-pressed="true"></button> <button type="button" data-vera-color-swatch style="--vera-color-swatch-color:teal" aria-label="Teal" aria-pressed="false"></button> <button type="button" data-vera-color-swatch style="--vera-color-swatch-color:gold" aria-label="Gold, sold out" aria-pressed="false" aria-disabled="true"></button>',
    },
    {
      title: 'Radios',
      note: 'The second is half clear, over the checkerboard',
      markup:
        '<fieldset><legend>Paint</legend><label data-vera-color-swatch style="--vera-color-swatch-color:coral"><input type="radio" name="demo-swatch-paint" value="coral" checked> Coral</label> <label data-vera-color-swatch style="--vera-color-swatch-color:rgb(0 128 128 / .5)"><input type="radio" name="demo-swatch-paint" value="sea"> Sea, half clear</label> <label data-vera-color-swatch style="--vera-color-swatch-color:gold"><input type="radio" name="demo-swatch-paint" value="gold" disabled> Gold</label></fieldset>',
    },
    { title: 'A color shown, and nothing to press', markup: '<span data-vera-color-swatch role="img" aria-label="Coral" style="--vera-color-swatch-color:coral;--vera-color-swatch-size:3em"></span>' },
    { title: 'Our look dropped', markup: '<label data-vera-color-swatch data-vera-look="none"><input type="radio" name="demo-swatch-plain" value="coral"> Coral</label>' },
  ],
} as const satisfies ComponentDemo;

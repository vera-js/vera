import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-chip]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const chipDemo = {
  ask: 'Is a chosen filter told apart without its color? Is the cross easy to press, with a ring of its own? Removing is the page\'s own code, so here a press on it does nothing.',
  states: [
    { title: 'A tag', markup: '<span data-vera-chip>Design</span>' },
    {
      title: 'Removable',
      note: 'The button is empty, so the cross is drawn',
      markup: '<span data-vera-chip>Design<button type="button" aria-label="Remove Design"></button></span> <span data-vera-chip>Research<button type="button" aria-label="Remove Research"></button></span>',
    },
    { title: 'With a glyph at the start', markup: '<span data-vera-chip><span data-vera-part="start" aria-hidden="true">★</span>Favorites</span>' },
    {
      title: 'Filters: any number',
      markup:
        '<fieldset><legend>Topics</legend><label data-vera-chip><input type="checkbox" name="demo-chip-topic" value="news" checked> News</label> <label data-vera-chip><input type="checkbox" name="demo-chip-topic" value="sport"> Sport</label> <label data-vera-chip><input type="checkbox" name="demo-chip-topic" value="local" disabled> Local</label></fieldset>',
    },
    {
      title: 'Filters: one',
      markup:
        '<fieldset><legend>Size</legend><label data-vera-chip><input type="radio" name="demo-chip-size" value="s" checked> Small</label> <label data-vera-chip><input type="radio" name="demo-chip-size" value="l"> Large</label></fieldset>',
    },
    { title: 'Our look dropped', markup: '<label data-vera-chip data-vera-look="none"><input type="checkbox" name="demo-chip-plain"> News</label>' },
  ],
} as const satisfies ComponentDemo;

import type { ComponentDemo } from '@verajs/shared-types';

const PICTURE = `<img data-vera-part="media" alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='140'%3E%3Crect width='320' height='140' fill='%2390b4d8'/%3E%3Cpath d='M0 140 110 50l70 60 50-40 90 70z' fill='%23385170'/%3E%3C/svg%3E">`;

/** **[data-vera-card]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const cardDemo = {
  ask: 'Is the space the same on every side, and does the picture meet the corners? In the linked card, press anywhere but the button: one link, one tab stop, a ring round the card.',
  states: [
    {
      title: 'Header, text and footer',
      markup:
        '<article data-vera-card><header data-vera-part="header"><h3 data-vera-part="title">Team plan</h3><p data-vera-part="description">For up to ten people.</p></header><p>Shared projects and a month of history.</p><footer data-vera-part="footer"><button type="button">Choose</button></footer></article>',
    },
    { title: 'Raised, with a picture', markup: `<article data-vera-card="raised">${PICTURE}<h3 data-vera-part="title">Up the ridge</h3><p data-vera-part="description">Four hours, no shade.</p></article>` },
    {
      title: 'The whole card as one link',
      markup: '<article data-vera-card><h3 data-vera-part="title"><a href="#card" data-vera-part="link">Release notes</a></h3><p>What changed this month.</p><footer data-vera-part="footer"><button type="button">Save for later</button></footer></article>',
    },
    { title: 'Its padding by token', markup: '<section data-vera-card style="--vera-card-padding:.75em"><h3 data-vera-part="title">Tight</h3><p>Less room on every side.</p></section>' },
    { title: 'Our look dropped', markup: '<article data-vera-card data-vera-look="none"><h3 data-vera-part="title">Team plan</h3><p>For up to ten people.</p></article>' },
  ],
} as const satisfies ComponentDemo;

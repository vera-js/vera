import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-nav]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const navDemo = {
  ask: 'Is the current page told apart without its color? Close the group that holds it: the group is marked in its place.',
  states: [
    {
      title: 'A list with a group',
      markup:
        '<nav data-vera-nav aria-label="Docs"><ul><li><a href="#nav">Start</a></li><li><details open><summary>Guides</summary><ul><li><a href="#nav" aria-current="page">Forms</a></li><li><a href="#nav">Tables</a></li></ul></details></li><li><a href="#nav">Reference</a></li></ul></nav>',
    },
    {
      title: 'A closed group that holds the current page',
      markup:
        '<nav data-vera-nav aria-label="Docs, closed"><ul><li><a href="#nav">Start</a></li><li><details><summary>Guides</summary><ul><li><a href="#nav" aria-current="page">Forms</a></li></ul></details></li></ul></nav>',
    },
    {
      title: 'A bar',
      markup: '<nav data-vera-nav data-vera-orientation="horizontal" aria-label="Site"><ul><li><a href="#nav" aria-current="true">Docs</a></li><li><a href="#nav">Blog</a></li><li><a href="#nav">About</a></li></ul></nav>',
    },
    { title: 'Our look dropped', markup: '<nav data-vera-nav data-vera-look="none" aria-label="Docs, unstyled"><ul><li><a href="#nav" aria-current="page">Start</a></li><li><a href="#nav">Guides</a></li></ul></nav>' },
  ],
} as const satisfies ComponentDemo;

import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-virtual-list>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const virtualListDemo = {
  ask: 'The rows are the page\'s own, so without its script these are the first ones alone, and room under them for the others. Scroll by the wheel, the bar and the keys.',
  states: [
    {
      title: 'The first rows, as a server sends them',
      markup:
        '<vera-virtual-list count="12" estimate="24" overscan="2" aria-label="Files" style="block-size:120px"><ul>' +
        Array.from({ length: 12 }, (_, i) => `<li data-index="${i}">File ${i + 1}</li>`).join('') +
        '</ul></vera-virtual-list>',
    },
  ],
} as const satisfies ComponentDemo;

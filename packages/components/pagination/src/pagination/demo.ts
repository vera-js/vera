import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-pagination]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const paginationDemo = {
  ask: 'Is the current page told apart without its color? In the row a script draws, press "Next" again and again: it stays under the pointer.',
  states: [
    {
      title: 'Links',
      markup:
        '<nav data-vera-pagination aria-label="Results"><ul><li><a aria-label="Previous page" role="link" aria-disabled="true">‹</a></li><li><a href="#pagination" aria-label="Page 1" aria-current="page">1</a></li><li><a href="#pagination" aria-label="Page 2">2</a></li><li aria-hidden="true">…</li><li><a href="#pagination" aria-label="Page 9">9</a></li><li><a href="#pagination" aria-label="Next page">›</a></li></ul></nav>',
    },
    {
      title: 'A row drawn from pages()',
      markup: '<nav data-vera-pagination aria-label="Photos"><ul></ul></nav>',
      script: `import { pages } from '@vera-components/pagination';

const TOTAL = 20;
const list = root.querySelector('ul');
const item = (text, label, page, current) =>
  \`<li><button type="button" value="\${page}" aria-label="\${label}"\${page === current ? ' aria-current="page"' : ''}\${page < 1 || page > TOTAL ? ' disabled' : ''}>\${text}</button></li>\`;
const draw = (current) => {
  const row = pages(current, TOTAL).map((page) => (page === null ? '<li aria-hidden="true">…</li>' : item(page, 'Page ' + page, page, current)));
  list.innerHTML = item('‹', 'Previous page', current - 1) + row.join('') + item('›', 'Next page', current + 1);
};
draw(1);
list.addEventListener('click', ({ target }) => {
  if (target.localName !== 'button') return;
  const name = target.getAttribute('aria-label');
  draw(Number(target.value));
  list.querySelector(\`[aria-label="\${name}"]:enabled\`)?.focus();
});`,
    },
    {
      title: 'With a page size',
      markup:
        '<nav data-vera-pagination aria-label="Orders"><ul><li><button type="button" aria-label="Page 1">1</button></li><li><button type="button" aria-label="Page 2" aria-current="page">2</button></li><li><button type="button" aria-label="Page 3">3</button></li></ul><form><label>Per page <select name="size"><option>10</option><option selected>25</option><option>50</option></select></label> <label>Page <input name="page" inputmode="numeric" size="4"></label> <button>Go</button></form></nav>',
    },
    { title: 'Our look dropped', markup: '<nav data-vera-pagination data-vera-look="none" aria-label="Results, unstyled"><ul><li><a href="#pagination" aria-label="Page 1" aria-current="page">1</a></li><li><a href="#pagination" aria-label="Page 2">2</a></li></ul></nav>' },
  ],
} as const satisfies ComponentDemo;

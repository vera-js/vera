import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-toc>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const tocDemo = {
  ask: 'Scroll the page and follow a link: exactly one link is current. Judge its edge beside the others, and the nested list.',
  states: [
    {
      title: 'Two levels',
      markup:
        '<vera-toc><nav aria-label="On this page"><ol><li><a href="#toc-a">One</a><ol><li><a href="#toc-b">One, a part</a></li></ol></li><li><a href="#toc-c">Two</a></li></ol></nav></vera-toc><h3 id="toc-a">One</h3><p>Text</p><h4 id="toc-b">One, a part</h4><p>Text</p><h3 id="toc-c">Two</h3><p>Text</p>',
    },
    { title: 'Look none', markup: '<vera-toc data-vera-look="none"><nav aria-label="Plain"><ul><li><a href="#toc-c">Two</a></li></ul></nav></vera-toc>' },
  ],
} as const satisfies ComponentDemo;

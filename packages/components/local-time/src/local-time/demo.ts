import type { ComponentDemo } from '@verajs/shared-types';

const TIME = '<time datetime="2026-12-02T22:30:00Z">December 2, 2026, 22:30 UTC</time>';

/**
 * **<vera-local-time>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const localTimeDemo = {
  ask: 'Is each time yours, and the birthday still December 2?',
  states: [
    { title: 'Yours', markup: `<vera-local-time>${TIME}</vera-local-time>` },
    { title: 'Styles', markup: `<vera-local-time date-style="full" time-style="long">${TIME}</vera-local-time>` },
    {
      title: 'Parts',
      markup: `<vera-local-time weekday="long" day="numeric" month="long" year="numeric" hour="2-digit" minute="2-digit" second="2-digit" hour-cycle="h23">${TIME}</vera-local-time>`,
    },
    { title: 'Where it happens', markup: `<vera-local-time time-zone="Europe/Paris" time-zone-name="short">${TIME}</vera-local-time>` },
    { title: 'A date alone, in Japanese', note: 'no zone moves it', markup: '<p lang="ja"><vera-local-time date-style="long"><time datetime="2026-12-02">2026-12-02</time></vera-local-time></p>' },
  ],
} as const satisfies ComponentDemo;

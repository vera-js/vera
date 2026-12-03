import type { ComponentDemo } from '@verajs/shared-types';

const DAYS =
  '<ol><li data-day="2026-12-03"><h3>3 December</h3><ul><li data-start="09:00" data-end="10:00"><a href="#e1">09:00 Stand-up</a></li><li data-start="14:00"><a href="#e2">14:00 Review</a></li></ul></li><li data-day="2026-12-08"><h3>8 December</h3><ul><li><a href="#e3">Launch</a></li></ul></li></ol>';
const BAR =
  '<p><button type="button" data-vera-part="previous">Earlier</button> <button type="button" data-vera-part="today">Today</button> <button type="button" data-vera-part="next">Later</button> <strong data-vera-part="heading"></strong></p>';

/**
 * **<vera-scheduler>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const schedulerDemo = {
  ask: 'Does the month read at a glance? Drag an event to another day (nothing moves here: the page does that), and walk the days with the arrows, Enter and Escape.',
  states: [
    { title: 'Month', markup: `<vera-scheduler date="2026-12-03" today="2026-12-03" movable selectable aria-label="Posts" lang="en">${BAR}${DAYS}</vera-scheduler>` },
    { title: 'Agenda', markup: `<vera-scheduler view="agenda" date="2026-12-03" today="2026-12-03" aria-label="Posts" lang="en">${BAR}${DAYS}</vera-scheduler>` },
    { title: 'A week from Monday', markup: `<vera-scheduler date="2026-12-03" first-day="mon" aria-label="Posts" lang="en">${DAYS}</vera-scheduler>` },
    { title: 'No look', markup: `<vera-scheduler data-vera-look="none" date="2026-12-03" aria-label="Posts" lang="en">${DAYS}</vera-scheduler>` },
  ],
} as const satisfies ComponentDemo;

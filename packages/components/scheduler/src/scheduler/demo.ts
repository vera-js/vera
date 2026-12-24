import type { ComponentDemo } from '@verajs/shared-types';

const DAYS =
  '<ol><li data-day="2026-12-03"><h3>3 December</h3><ul><li data-start="09:00" data-end="10:00"><a href="#e1">09:00 Stand-up</a></li><li data-start="14:00"><a href="#e2">14:00 Review</a></li></ul></li><li data-day="2026-12-08"><h3>8 December</h3><ul><li data-end="2026-12-15"><a href="#e3">Launch</a></li></ul></li></ol>';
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
    { title: 'Month', markup: `<vera-scheduler date="2026-12-03" today="2026-12-03" movable multiple resizable selectable aria-label="Posts" lang="en">${BAR}${DAYS}</vera-scheduler>` },
    { title: 'Agenda', markup: `<vera-scheduler view="agenda" date="2026-12-03" today="2026-12-03" aria-label="Posts" lang="en">${BAR}${DAYS}</vera-scheduler>` },
    { title: 'A week from Monday', markup: `<vera-scheduler date="2026-12-03" first-day="mon" aria-label="Posts" lang="en">${DAYS}</vera-scheduler>` },
    { title: 'The month alone, from Monday', markup: `<vera-scheduler month-only date="2026-12-03" first-day="mon" aria-label="Posts" lang="en">${DAYS}</vera-scheduler>` },
    { title: 'No look', markup: `<vera-scheduler data-vera-look="none" date="2026-12-03" aria-label="Posts" lang="en">${DAYS}</vera-scheduler>` },
    {
      title: 'Words of your own',
      note: 'They are said, or name what is not drawn.',
      markup: `<vera-scheduler date="2026-12-03" from="07:00" to="20:00" movable multiple resizable selectable resized-message="Until {place}" picked-label="(chosen)" picked-message="{count} chosen" add-label="Add on {date}" day-label="{date}: {count}" continues-label="{count} more" cut-label="(moving)" cut-message="Moving {count}" place-message="Now {place}" moved-message="Moved to {date}" unmoved-message="Left there" range-message="{range} is shown" aria-label="Posts" lang="en">${DAYS}</vera-scheduler>`,
    },
  ],
  interactive: [
    { part: 'cut', how: 'Tab to a day, Enter, then Ctrl+X on an event.' },
    { part: 'picked', how: 'Ctrl or Cmd and a press on an event, or Shift and a press on another.' },
    { part: 'box', how: 'Press the mouse on the empty part of a day and drag over events.' },
    { part: 'hours', how: "Give it the week of ./week: scheduler.views = { week }, view=\"week\"." },
    { part: 'place', how: 'In the week, drag an event over the hours, or Ctrl+X and the arrows.' },
  ],
} as const satisfies ComponentDemo;

import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-date-picker>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const datePickerDemo = {
  ask: 'Judge the button beside the input and the calendar under it. Open it by the button and by Space in the input, choose a day, press Escape, press outside, and Tab past the end. On a phone, tap the input and then the button.',
  states: [
    { title: 'In a label', markup: '<vera-date-picker><label>Departure <input type="date" name="departure" value="2026-12-16"></label></vera-date-picker>' },
    {
      title: 'With min and max, required',
      note: 'The input judges what is typed; the calendar refuses the same days.',
      markup: '<form><vera-date-picker><label>Delivery <input type="date" name="delivery" min="2026-12-07" max="2027-01-20" required></label></vera-date-picker> <button>Send</button></form>',
    },
    {
      title: 'A range',
      note: 'Two inputs, one calendar: press the first day and then the last.',
      markup:
        '<vera-date-picker><label>Arrival <input type="date" name="arrival" value="2026-12-28"></label><label>Departure <input type="date" name="departure" value="2027-01-02"></label><div data-vera-part="popup" popover><vera-calendar months="2"></vera-calendar></div></vera-date-picker>',
    },
    { title: 'A day and a time', note: 'The calendar changes the day; the time is typed, and stays.', markup: '<vera-date-picker><label>Pickup <input type="datetime-local" name="pickup" value="2026-12-16T14:30"></label></vera-date-picker>' },
    { title: 'With a clear button', markup: '<vera-date-picker clear-label="Clear"><label>Reminder <input type="date" value="2026-12-16"></label></vera-date-picker>' },
    {
      title: 'Presets',
      note: 'Buttons of the page, each with the days it means. They wear the page\'s own look.',
      markup:
        '<vera-date-picker><label>From <input type="date" name="from"></label><label>To <input type="date" name="to"></label><div data-vera-part="popup" popover><button type="button" data-vera-part="preset" value="today-6/today">Last 7 days</button> <button type="button" data-vera-part="preset" value="today-29/today">Last 30 days</button><vera-calendar></vera-calendar></div></vera-date-picker>',
    },
    {
      title: 'Your own popover',
      note: 'A calendar that starts on Monday, and a line under it.',
      markup:
        '<vera-date-picker trigger-label="Open calendar"><label>Week <input type="date" name="week" value="2026-12-16"></label><div data-vera-part="popup" popover><vera-calendar first-day="mon"></vera-calendar><p>We deliver from Monday.</p></div></vera-date-picker>',
    },
    {
      title: 'Right to left',
      note: 'The calendar follows the page\'s language, the input the browser\'s.',
      markup:
        '<div lang="ar-EG" dir="rtl"><vera-date-picker trigger-label="اختر تاريخًا"><label>المغادرة <input type="date" value="2026-12-16"></label><div data-vera-part="popup" popover><vera-calendar previous-label="الشهر السابق" next-label="الشهر التالي"></vera-calendar></div></vera-date-picker></div>',
    },
    { title: 'Disabled and read-only', markup: '<vera-date-picker><label>Closed <input type="date" value="2026-12-16" disabled></label></vera-date-picker> <vera-date-picker><label>Fixed <input type="date" value="2026-12-16" readonly></label></vera-date-picker>' },
    { title: 'Unstyled', markup: '<vera-date-picker data-vera-look="none"><label>Plain <input type="date" value="2026-12-16"></label></vera-date-picker>' },
  ],
  interactive: [{ part: 'clear', how: 'Open the calendar of the picker with a clear button: it is made at the first opening.' }, { part: 'point', how: 'Open the calendar inside a transformed element in Firefox: the popover is placed by this node, made then.' }],
} as const satisfies ComponentDemo;

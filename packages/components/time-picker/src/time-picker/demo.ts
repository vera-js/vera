import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-time-picker>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const timePickerDemo = {
  ask: 'Judge the button beside the input and the list under it. Open it by the button and by Space in the input, move with the arrows, type 14, choose with Enter, press Escape, press outside. On a phone, tap the input and then the button.',
  states: [
    { title: 'In a label', markup: '<vera-time-picker><label>Start <input type="time" name="start" value="09:00"></label></vera-time-picker>' },
    {
      title: 'Opening hours, every 15 minutes, required',
      note: 'The input judges what is typed; the list offers nothing it would refuse.',
      markup: '<form><vera-time-picker interval="15"><label>Visit <input type="time" name="visit" min="08:00" max="18:00" step="900" required></label></vera-time-picker> <button>Send</button></form>',
    },
    { title: 'With now', note: 'The first row writes the time it is when you choose it.', markup: '<vera-time-picker now-label="Now"><label>Left at <input type="time" name="left"></label></vera-time-picker>' },
    { title: 'With clear', note: 'A row before the times empties the input.', markup: '<vera-time-picker clear-label="Clear"><label>Reminder <input type="time" name="reminder" value="08:30"></label></vera-time-picker>' },
    { title: 'Past midnight', note: 'min is later than max.', markup: '<vera-time-picker><label>Night shift <input type="time" name="shift" min="22:00" max="04:00" value="23:40"></label></vera-time-picker>' },
    {
      title: 'Your own slots, one taken',
      markup:
        '<vera-time-picker><label>Slot <input type="time" name="slot" list="demo-slots"></label><datalist id="demo-slots"><option value="09:15" label="9:15, early"></option><option value="10:40" disabled></option><option value="13:05"></option></datalist></vera-time-picker>',
    },
    { title: 'Twenty-four hours', note: 'The list only: the input is written by the browser.', markup: '<vera-time-picker hour-cycle="h23"><label>Departure <input type="time" value="14:30"></label></vera-time-picker>' },
    { title: 'Right to left', markup: '<div lang="ar-EG" dir="rtl"><vera-time-picker trigger-label="اختر وقتًا"><label>البداية <input type="time" value="09:00"></label></vera-time-picker></div>' },
    { title: 'Disabled and read-only', markup: '<vera-time-picker><label>Closed <input type="time" value="09:00" disabled></label></vera-time-picker> <vera-time-picker><label>Fixed <input type="time" value="09:00" readonly></label></vera-time-picker>' },
    { title: 'Unstyled', markup: '<vera-time-picker data-vera-look="none"><label>Plain <input type="time" value="09:00"></label></vera-time-picker>' },
  ],
  interactive: [
    { part: 'option', how: 'Open any of them: the times are made at the opening.' },
    { part: 'point', how: 'Open the list inside a transformed element in Firefox: the popover is placed by this node, made then.' },
  ],
} as const satisfies ComponentDemo;

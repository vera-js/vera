import type { ComponentDemo } from '@verajs/shared-types';

/** The demo's cities. */
const CITIES = ['Oslo', 'Paris', 'Porto', 'Prague', 'São Paulo', 'Zürich'].map((city) => `<option>${city}</option>`).join('');
/** More than are drawn at once. */
const MANY = Array.from({ length: 412 }, (_, at) => `<option>Room ${at + 1}</option>`).join('');

/**
 * **<vera-combobox>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const comboboxDemo = {
  ask: 'Judge the list under the input and its active row. Type, take a suggestion by the arrows and Enter and by a press, then undo. Press Enter with nothing active, Escape, Tab, and outside. On a phone, tap the input with the keyboard up.',
  states: [
    { title: 'A datalist', markup: `<vera-combobox><label>City <input name="city" list="demo-cities"></label><datalist id="demo-cities">${CITIES}</datalist></vera-combobox>` },
    {
      title: 'Labels, a disabled one, and an open button',
      note: 'The button shows every suggestion, whatever the text.',
      markup:
        '<vera-combobox><label>Airport <input name="airport" list="demo-airports" value="OSL"></label><button data-vera-part="trigger" aria-label="Show airports">▾</button><datalist id="demo-airports"><option value="OSL">Oslo</option><option value="CDG" disabled>Paris, closed</option><option value="LIS">Lisbon</option></datalist></vera-combobox>',
    },
    {
      title: 'Groups',
      note: 'Type "p": a group with no match is not shown. The arrows go past the headings.',
      markup:
        '<vera-combobox><label>Stop <input name="stop" list="demo-stops"></label><datalist id="demo-stops"><optgroup label="Europe"><option>Oslo</option><option>Paris</option><option>Porto</option></optgroup><optgroup label="South America"><option>Lima</option><option>Quito</option></optgroup><optgroup label="Asia, closed" disabled><option>Osaka</option><option>Seoul</option></optgroup></datalist></vera-combobox>',
    },
    { title: 'More than are drawn', note: '412 suggestions: the last line says so. The empty field\'s list starts at Room 40.', markup: `<vera-combobox start-at="Room 40" more-label="{shown} of {total} rooms" count-label="Rooms: {total}"><label>Room <input list="demo-rooms"></label><datalist id="demo-rooms">${MANY}</datalist></vera-combobox>` },
    {
      title: 'Rows of your own',
      markup:
        '<vera-combobox><label>Fruit <input name="fruit"></label><ul data-vera-part="list" popover="manual"><li data-value="apple"><b>Apple</b>, in season</li><li data-value="pear"><b>Pear</b>, from October</li></ul></vera-combobox>',
    },
    {
      title: 'A box of your own around the input',
      note: 'The list is under the box, and as wide.',
      markup: `<vera-combobox><div data-vera-part="box" style="display:inline-flex;align-items:center;gap:8px;padding:4px 8px;border:1px solid"><span aria-hidden="true">✈</span><input aria-label="Flight to" list="demo-cities" style="border:0"></div></vera-combobox>`,
    },
    {
      title: 'Strict, and the first row active',
      note: 'A text that is no suggestion is kept and is invalid. Enter takes the first match once typing rests.',
      markup: `<form><vera-combobox strict strict-message="Choose a city we fly to." auto-highlight><label>To <input name="to" list="demo-to" required></label><datalist id="demo-to">${CITIES}</datalist></vera-combobox> <button>Send</button></form>`,
    },
    {
      title: 'Completed in the text',
      note: 'Type "p", go on typing, then try Backspace, Escape and Tab. "sao" becomes "sao Paulo": what was typed stays as it is.',
      markup: `<vera-combobox complete-inline><label>Via <input name="via" list="demo-via"></label><datalist id="demo-via">${CITIES}</datalist></vera-combobox>`,
    },
    {
      title: 'Loading, filtered by the page',
      markup: '<vera-combobox filter="none" loading-label="Loading cities" empty-label="No cities"><label>From <input list="demo-loading"></label><datalist id="demo-loading" aria-busy="true"></datalist></vera-combobox>',
    },
    { title: 'Right to left', markup: '<div dir="rtl"><vera-combobox><label>City <input list="demo-rtl"></label><datalist id="demo-rtl"><option value="القاهرة">Cairo</option><option value="الرياض">Riyadh</option></datalist></vera-combobox></div>' },
    { title: 'Disabled', markup: '<vera-combobox><label>Closed <input list="demo-cities" value="Oslo" disabled></label></vera-combobox>' },
    { title: 'Unstyled', markup: '<vera-combobox data-vera-look="none"><label>Plain <input list="demo-cities"></label></vera-combobox>' },
  ],
  interactive: [
    { part: 'option', how: 'Press the input: each suggestion is one.' },
    { part: 'option-value', how: 'Press an input with a datalist: the first line of a suggestion.' },
    { part: 'option-label', how: 'Press the airport input: the second line of a suggestion.' },
    { part: 'group', how: 'Press the stop input: each heading and the rows under it.' },
    { part: 'group-label', how: 'Press the stop input: "Europe".' },
    { part: 'more', how: 'Press the room input and scroll to the end of its list.' },
  ],
} as const satisfies ComponentDemo;

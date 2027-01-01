# @vera-components/calendar

`<vera-calendar>`: a month grid for picking a date. The value is an ISO date, never a `Date`, and no time zone moves it. Names, digits, the first day of the week and the weekend come from the page's language.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/calendar';

wire([renderer]);
document.body.innerHTML = '<vera-calendar aria-label="Departure" name="departure" value="2026-12-16" min="2026-12-07"></vera-calendar>';
document.querySelector('vera-calendar').addEventListener('change', (event) => console.log(event.target.value));
```

This element draws, so it needs the renderer. Where `<vera-calendar>` is in the page's HTML already, put the `wire` line in a file
of its own and import that file first: imports run before the lines under them.

For a date alone with no design of your own, `<input type="date">` costs nothing and works with no script. This element
has no fallback of its own: with no script and no server render it is empty.

**The value** is `YYYY-MM-DD`, years 0001 to 9999, in the Gregorian calendar whatever the language's own. Anything else is
no date, and development says so. A script's write to `value` or `month` is shown and fires nothing. The property never
changes the attribute, which is what a form reset goes back to. A value outside `min` and `max` is shown as chosen and
submitted: nothing here validates.

**A range, or several dates.** `selection="range"` takes two presses, in either order, and its value is both ends with a slash
between, as ISO 8601 writes one: `2026-12-07/2026-12-12`. Nothing changes and nothing fires until the second press; until
then the days it would cover are marked, and Escape gives up. A range never covers a day that cannot be chosen: a press past
one starts again there. `selection="multiple"` adds a date at each press, or takes it out, and its value is the dates in order
with spaces between. Either is submitted as that one string.

A press on the words of a `<label for>` its id goes to the day that Tab goes to. Name the calendar with `aria-label` or `aria-labelledby` too: they make it a group a screen reader names.

```html
<vera-calendar selection="range" name="stay" value="2026-12-07/2026-12-12"></vera-calendar>
```

**Several months.** `months="2"` shows that many side by side, up to 12, and they wrap where there is no room. `month` is the
first of them. The buttons move them all by one; the keys walk from one month into the next, and the months follow only when
the day leaves them. It is still one tab stop.

**Rows.** Every month has six, so nothing under the calendar moves as the month turns. `weeks="fit"` draws only those a month needs,
four to six, and with several months each has its own number.

**Month and year menus.** `month-menus` puts two native `<select>`s in place of the title, for a date far away, as a birthday.
Their names and their order are the language's own. The years run from `min` to `max` (with several months, to the last year
the first of them can be in), so give both; without one the list goes a hundred years back or ten on. Their own `input` and `change` stay inside: a listener on the calendar hears of days only, and of
a new month through `calendarmonth`.

**Week numbers.** `week-numbers` begins each row with its ISO 8601 number: weeks from Monday, week 1 the one with the year's
first Thursday. Where the page's week begins on another day, a row has the number its Thursday is in. A screen reader hears
the engine's own word for it, "week 51".

**Which days can be chosen**: `min`, `max`, and a function, asked with each shown date:

```js
calendar.unavailable = (date) => booked.has(date);
```

Days that cannot be chosen stay focusable, so a screen reader user meets them too. Months wholly outside
`min` and `max` are not reached. The function runs in every render, so it should only look up, and never throw; assign a new function to
have it asked again.

**A note on a day**: a few characters under its number, and what they mean, for a screen reader:

```js
calendar.note = (date) => (posts.has(date) ? { text: '••', label: `${posts.get(date)} posts` } : null);
```

With no `text` it is a dot. `label` is added to the day's name: "Thursday, December 3, 2026, 2 posts". Give one always, or a
screen reader user hears nothing of the note. There is room for about four characters. The function runs as `unavailable` does: it
should only look up, and a new function has it asked again.

**Keys**, as in the APG's date grid. The grid is one tab stop.

| Key | Moves to |
| --- | --- |
| Left, Right | the day before, after (swapped right to left) |
| Up, Down | the same day a week before, after |
| Home, End | the first, last day of the week |
| PageUp, PageDown | the month before, after, on the same date or the month's last |
| Shift+PageUp, Shift+PageDown | the year before, after |
| Enter, Space | chooses the day |
| Escape | gives up a range that has only its first day |

**Events**, all bubbling, for the user's own moves only. `beforecalendarselect` comes first and can be canceled; its detail
is `{ value, previous, reason }`. Then `input` and `change`, as on a native control. Pressing the chosen day again changes nothing, so it fires neither.
`calendarday`, `{ date, reason }`, follows every press on a day that can be chosen, the chosen one again too: close a popup of yours by it. In a range it is each of the two presses.
`calendarmonth`, `{ month: '2026-12' }`, is for loading what you show on a month's days.

**In a form** it submits `value` under `name`, given as an attribute or a property, resets (a range that has only its first day is given up), and follows `disabled` and a disabled `<fieldset>` (a day that had focus loses it then, as a native control does). There is no
`required` yet.

**Today** is the reader's own, by their clock and zone, read at each render. `today="2026-12-10"` sets it instead, for a
business that runs on one zone's day.

**Words.** Everything but two names comes from the engine: `previous-label` and `next-label` are English by default. The
language is the nearest `lang`, read at each render: with none, the names are in the browser's.
For the reader's own language in a page of another, write `calendar.lang = navigator.language` before you put it in the page. `first-day="mon"` overrides the language's first day,
and `weekday-format="narrow"` writes the days over the columns as narrow as the language does, `M` for Monday.

**The two buttons' icons.** `previousIcon` and `nextIcon` take a node or a template of yours in place of `‹` and `›`:

```js
calendar.previousIcon = html`<svg viewBox="0 0 8 8" width="12" height="12" fill="none" stroke="currentColor"><path d="M5 1 2 4l3 3"/></svg>`;
```

Draw them pointing left and right: in a page that is right to left we turn them. Where yours is turned already, undo ours:
`vera-calendar [data-vera-part="icon"] { scale: none }`. The buttons keep their names, and a text in the icon is not read.

In a page rendered on a server, import the component that gives the icon before `@vera-components/calendar`, and don't import the calendar in it: then
the served month is kept. The other way round it is drawn again as the page wakes, and the console says so.

**A date, typed or chosen.** Start from the platform's own `<input type="date">`, and let the page put a text field with a calendar before it. The text is
the reader's, in the page's language; the date input goes on under it as a hidden field, with its name and the `YYYY-MM-DD` that is sent:

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { anchor } from '@verajs/hooks/anchor';
import { lightDismiss } from '@verajs/hooks/light-dismiss';
import '@vera-components/calendar';

wire([renderer]);
document.body.innerHTML = `
  <form>
    <label>Due <input type="date" name="due" value="2026-10-03" required></label>
    <button>Save</button>
  </form>`;

const language = document.documentElement.lang || 'en-US';
const formatter = (options) => new Intl.DateTimeFormat(language, { ...options, calendar: 'gregory', numberingSystem: 'latn', timeZone: 'UTC' });
const shown = formatter({ weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
const write = (iso) => shown.format(new Date(iso));

const plain = (words) => words.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const wordOf = (options, type, day) => plain(formatter(options).formatToParts(day).find((part) => part.type === type).value).replace('.', '');
const months = Array.from({ length: 12 }, (_, at) => ['long', 'short'].map((month) => wordOf({ weekday: 'short', year: 'numeric', month, day: 'numeric' }, 'month', Date.UTC(2026, at, 1))));
const weekdays = Array.from({ length: 14 }, (_, at) => wordOf({ weekday: at < 7 ? 'short' : 'long' }, 'weekday', Date.UTC(2026, 0, at + 1)));
/** The words between the parts, as "de" in "3 de octubre". */
const joining = [shown, formatter({ month: 'long', day: 'numeric' })].flatMap((each) => each.formatToParts(0)).flatMap(({ type, value }) => (type === 'literal' ? (plain(value).match(/\p{L}+/gu) ?? []) : []));
/** The language's own order of day, month and year. */
const order = formatter().formatToParts(0).map((part) => part.type).filter((type) => type !== 'literal');

/** "Oct 3", "3 October 2026", "10/3/26" in the language's order, or "2026-10-03". A year left out is this one. Null is no date. */
const read = (text) => {
  const words = (plain(text).match(/\p{L}+/gu) ?? []).filter((word) => !joining.includes(word));
  const numbers = text.match(/\d+/g) ?? [];
  /** The weekday says nothing new. "mar" is one, and a month too, in French: where it could be either, it is the month. */
  const weekday = words.findIndex((word) => weekdays.includes(word));
  if (weekday >= 0 && (words.length > 1 || numbers.length > 2)) words.splice(weekday, 1);
  const [name, ...more] = words;
  /** Three letters at least of its name, or its short name. */
  const named = months.flatMap(([long, short], at) => ((name?.length > 2 && long.startsWith(name)) || name === short ? [at + 1] : []));
  if (more.length > 0 || (name && named.length !== 1)) return null;
  const yearFirst = numbers[0]?.length === 4;
  let types = yearFirst ? ['year', 'month', 'day'] : order;
  if (name) types = yearFirst ? ['year', 'day'] : ['day', 'year'];
  else if (numbers.length === 2) types = types.filter((type) => type !== 'year');
  if (numbers.length > types.length) return null;
  const found = Object.fromEntries(numbers.map((number, at) => [types[at], number]));
  const year = found.year ?? String(new Date().getFullYear());
  const month = name ? named[0] : found.month;
  if (!/^(\d\d|[1-9]\d{3})$/.test(year) || !month || !found.day) return null;
  const iso = [year.padStart(4, '20'), String(month).padStart(2, '0'), found.day.padStart(2, '0')].join('-');
  /** February 30 is no date, or one in March, by engine. */
  const day = new Date(iso);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(iso) ? iso : null;
};

const date = document.querySelector('input[name="due"]');

const serve = () => {
  const label = date.closest('label');
  const field = document.createElement('div');
  const text = document.createElement('input');
  const popup = document.createElement('div');
  const calendar = document.createElement('vera-calendar');
  popup.id = 'due-calendar';
  popup.popover = 'manual';
  for (const [name, value] of [['role', 'dialog'], ['aria-label', 'Choose a date']]) popup.setAttribute(name, value);
  for (const [name, value] of [['role', 'combobox'], ['aria-haspopup', 'dialog'], ['aria-controls', popup.id], ['aria-expanded', 'false'], ['autocomplete', 'off']]) text.setAttribute(name, value);
  if (date.min) calendar.min = date.min;
  if (date.max) calendar.max = date.max;

  /** What is sent follows the text at each edit, so an old date is never sent under a new text; the text itself is never changed here. */
  const settle = () => {
    const found = read(text.value);
    date.value = calendar.value = found ?? '';
    if (found !== null) calendar.month = found.slice(0, 7);
    const outside = found !== null && ((date.min && found < date.min) || (date.max && found > date.max));
    text.setCustomValidity(text.value === '' ? '' : found === null ? `This is not a date. Write one like ${write('2026-12-31')}.` : outside ? 'This date cannot be chosen.' : '');
    return found;
  };

  const place = anchor(popup, text, { placement: 'bottom-start' });
  const close = () => {
    if (!popup.matches(':popover-open')) return;
    const back = popup.contains(document.activeElement);
    popup.hidePopover();
    place.close();
    dismiss.deactivate();
    text.setAttribute('aria-expanded', 'false');
    if (back) text.focus();
  };
  const dismiss = lightDismiss(field, close);
  const open = () => {
    if (popup.matches(':popover-open')) return;
    popup.showPopover();
    place.open();
    dismiss.activate();
    text.setAttribute('aria-expanded', 'true');
  };

  text.defaultValue = date.value === '' ? '' : write(date.value);
  text.required = date.required;
  date.type = 'hidden';
  date.before(text);
  label.before(field);
  popup.append(calendar);
  field.append(label, popup);
  settle();

  text.addEventListener('click', open);
  text.addEventListener('input', settle);
  text.addEventListener('change', () => {
    const found = settle();
    if (found !== null) text.value = write(found);
  });
  text.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === 'Tab') close();
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    open();
    calendar.querySelector('td[tabindex="0"]').focus();
  });
  calendar.addEventListener('change', () => {
    text.value = write(calendar.value);
    settle();
    close();
  });
  field.addEventListener('focusout', ({ relatedTarget }) => {
    if (relatedTarget !== null && !field.contains(relatedTarget)) close();
  });
  /** A reset puts the text back after this event. */
  date.form.addEventListener('reset', () => setTimeout(settle));
};

/** Half a date, typed before this ran, is in the platform's input alone: it is left there until the reader has finished it or gone on. */
const start = () => (date.validity.badInput ? date.addEventListener('blur', start, { once: true }) : serve());
start();
```

- **The calendar** opens at a press in the field and follows what is typed; the focus stays in the text. Down goes into it, Escape comes back, a day
  chosen is written in the text.
- **What is read**: a day with its month's name, or its first three letters, in the page's language, or numbers in that language's own order: `3/4` is
  March 4 in `en-US` and April 3 in `en-GB`. A weekday is passed over, right or wrong. The text is written out when the field is left, so the reader
  sees which day and year it was taken for.
- **Half a date, or one that is none** (`Oct`, `Feb 30`), sends nothing: the text stays as it was typed, the field is invalid and says why, and the
  form is not submitted. A form with `novalidate` sends an empty `due`.
- **With no script** the platform's date input is there, and sends the same `YYYY-MM-DD`. `min` and `max` on it are kept by the calendar and by the text;
  `step` is not. Check on the server, as ever.
- **Other languages:** every day of a year was read back as it is shown in 22 languages, English, German, French, Spanish, Arabic and Japanese among
  them. Chinese, Korean, Hebrew, Hindi, Thai, Persian and Vietnamese need a `read` of their own.
- **Not tried:** a screen reader, a phone.

**On a server** the month is rendered when a `value`, `month` or `today` says which and the element can see a `lang` (its own, if
nothing around it is rendered with it). Otherwise it is left empty, for the client. The reader's today is marked only in
the browser, just after hydration. If the server's and the browser's language data differ, hydration renders afresh and says so.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the element drops them all. Each day has its
date, so one can be styled: `[data-date="2026-12-25"]`; weekend days have `data-weekend`, a noted day has `data-note`, and its text is `td[data-note]::after`, drawn with the look off too; and a range's days
`data-range` (`start`, `middle`, `end`; `preview` beside them until it is made).

**With no look of ours.** `import '@vera-components/calendar/structure'` in place of `@vera-components/calendar` registers the same element with the keys, the names, the ranges and the form value, and none of the look: the engine's own table. Give it your own CSS, directives and motion, or link ours: `@vera-components/calendar/calendar.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the chosen day, since nothing else shows it: `td[aria-selected="true"]`. Today is `td[aria-current="date"]`, a day that cannot be chosen is `td[aria-disabled="true"]`, and the days of a range have `data-range`. A note with no `text` draws nothing until you give `td[data-note=""]::after` a content. With `months` or `month-menus` the title is shown beside the names or the menus. Days and buttons at least 24 × 24 CSS px, or with room around them. Under forced colors a background is not drawn: give the chosen day an edge or an underline too.

**Not yet:** other calendars. No
screen reader has been tried.

## As one file you can edit

`@vera-components/calendar/kit` is `<vera-calendar>` as one readable file, `kit/vera-calendar.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/calendar/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

```js
import './wiring.js';
import '@vera-components/calendar/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-calendar>` that is in the
page's HTML already would be there without its look, or empty.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/renderer`, `@verajs/styles`, `@vera-components/calendar/behavior` and `@vera-components/calendar/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/calendar` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.

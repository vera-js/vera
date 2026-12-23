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

```html
<vera-calendar selection="range" name="stay" value="2026-12-07/2026-12-12"></vera-calendar>
```

**Several months.** `months="2"` shows that many side by side, up to 12, and they wrap where there is no room. `month` is the
first of them. The buttons move them all by one; the keys walk from one month into the next, and the months follow only when
the day leaves them. It is still one tab stop.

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
is `{ value, previous, reason }`. Then `input` and `change`, as on a native control. Pressing the chosen day again fires nothing.
`calendarmonth`, `{ month: '2026-12' }`, is for loading what you show on a month's days.

**In a form** it submits `value` under `name`, given as an attribute or a property, resets (a range that has only its first day is given up), and follows `disabled` and a disabled `<fieldset>` (a day that had focus loses it then, as a native control does). There is no
`required` yet.

**Today** is the reader's own, by their clock and zone, read at each render. `today="2026-12-10"` sets it instead, for a
business that runs on one zone's day.

**Words.** Everything but two names comes from the engine: `previous-label` and `next-label` are English by default. The
language is the nearest `lang`, read at each render. `first-day="mon"` overrides the language's first day.

**On a server** the month is rendered when a `value`, `month` or `today` says which and the element can see a `lang` (its own, if
nothing around it is rendered with it). Otherwise it is left empty, for the client. The reader's today is marked only in
the browser, just after hydration. If the server's and the browser's language data differ, hydration renders afresh and says so.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the element drops them all. Each day has its
date, so one can be styled: `[data-date="2026-12-25"]`; weekend days have `data-weekend`, and a range's days
`data-range` (`start`, `middle`, `end`; `preview` beside them until it is made).

**Not yet:** other calendars. No
screen reader has been tried.

# @vera-components/scheduler

`<vera-scheduler>`: a calendar of events over days the page writes, each with its list. A month, an agenda, and views of the page's own, with events moved by a drag, by keys and by a date field.

<!-- recipe -->
```js
import '@vera-components/scheduler';

document.body.innerHTML = `
  <vera-scheduler date="2026-12-03" movable aria-label="Posts" lang="en">
    <p>
      <button type="button" data-vera-part="previous">Earlier</button>
      <button type="button" data-vera-part="next">Later</button>
      <strong data-vera-part="heading"></strong>
    </p>
    <ol>
      <li data-day="2026-12-03"><h3>3 December</h3>
        <ul>
          <li data-start="09:00" data-end="10:30"><a href="/e/1">Stand-up</a></li>
          <li><a href="/e/2">Offsite</a></li>
        </ul>
      </li>
    </ol>
  </vera-scheduler>`;
```

With no script it is a list of days under headings. The page writes the days that hold something, **in order**, and draws each event as it likes; the element puts the empty days between them and takes them away again.

## Days and times

- `data-day` is `YYYY-MM-DD`. An event stands once, in the day it begins. `data-start` is `HH:MM`, absent for a whole day. `data-end` is `HH:MM`, a last day `YYYY-MM-DD`, or both.
- **A day as the end is the event's last day, and it is part of the event** (iCalendar's `DTEND` is the day after).
- **Times are wall times, in no zone.** So a day always has 24 hours here, also on the two days of the year when the clocks change.
- **An event over several days is one bar**: your own node, over the days to its week's end, and a box of ours with its name in each later week. A press on one of ours clicks the first link or button of the event, so Ctrl and the middle button say nothing there, and an event with neither does nothing; it can't be dragged. A screen reader hears the event once, and each day's name says how many go on.

From an array of events, `daysOf` gives the days, also on a server:

<!-- recipe -->
```js
import { daysOf } from '@vera-components/scheduler/days-of';

const days = daysOf([{ start: '2026-12-03T09:00', end: '2026-12-03T10:30', title: 'Stand-up' }], { from: '2026-12-01', to: '2026-12-31' });
if (days[0].day !== '2026-12-03' || days[0].events[0].event.title !== 'Stand-up') throw new Error('not the day');
```

A wall time is never converted. An instant (`Z` or an offset) is, into `timeZone`, or the runtime's own zone without it: **on a server give it**, or each reader gets the server's day. An event that repeats is given once for each time: there are no recurrence rules here.

## Going to other days

Buttons of yours with `data-vera-part="previous"`, `"next"` and `"today"` step the view, and an empty node with `data-vera-part="heading"` gets what is on show. `schedulerrange` says that the user went to other days, with `from` and `to`: load what is in them, and write it into the list.

`first-day` is `sun` to `sat`; without it the language's own. The month fills its first and last week with its neighbors' days; with `month-only` it has its own alone, and those places are empty. Words of ours are attributes, `day-label`, `add-label`, `moved-message` and their like, all in `custom-elements.json`. `data-vera-look="none"` takes our look off and leaves the layout.

## Moving

Nothing is moved by the element. `schedulermove` says which events go where; write your data and render. Cancel it and nothing is said. `to.time` is null in a view without hours: the event keeps its time.

- **A drag**, with `movable`: with a mouse it is the platform's own. **A finger holds the event for 0.4 seconds** and then moves it; one that moves earlier scrolls the page. While it is held it has `data-vera-lifted`. Read on one Android phone (Chrome 159) on a trial page; no iPhone has been read.
- **Your own long press**: a `contextmenu` listener on an event is called when a held event is let go without a move, and not before. Nothing is pressed then. That event is ours: `isTrusted` is false and `button` is 0.
- **At the edge of the screen a held event scrolls** the calendar, then what is around it, then the page.
- **Keys**, with `movable`: Ctrl+X on an event, the arrows to a day, then Enter or Ctrl+V. Escape stops it. In a view with hours, where the events are in the Tab order, the arrows lead the cut event from time to time by the view's `next`. An agenda has no places for the arrows: go to an event of the other day by Tab and press Ctrl+V. A day with no event can't be reached so; that is what `moveTo` is for.
- **A page that loads by month keeps a cut event**: leave the node with `data-vera-cut` in the list when you write the next month, or the move is given up and that is said.
- **A "Move to…" button with a date field: write one.** It is the way for who can't drag, and WCAG 2.5.7 asks for it: `scheduler.moveTo([item], { day: field.value })`.
- **From a list outside**: with `movable`, call `scheduler.takeDrag(event, data)` in its `dragstart`; the drop fires `schedulerdrop` with your `data`. For a finger call it in `touchstart` too, by `addEventListener` on the row itself: a listener that is passive, as React's `onTouchStart` is, can't keep the page from scrolling. Give the row `user-select: none`.

### Longer and shorter

With `resizable`, an event's end edge is dragged with a mouse or a pen (8 px), or Alt with Up and Down moves its end: by half an hour in a view that draws its hours, else by a day. `schedulerresize` says where it would end; cancel it and nothing is said.

- `end` is the new end and `was` the old one: write `data-end` as `end.time ?? end.day`, or `${end.day}T${end.time}` where that day is later than the one the event is in. `24:00` is a day's end.
- **A finger has neither**: its drag is a scroll. Write a form with the end, as WCAG 2.5.7 asks: `scheduler.resizeTo(item, { day, time })`. It is also the way for who can't hit 8 px.
- **The edge is in the month, the week and the day**, an agenda has none. A view of your own draws it as an `::after` of the event with `cursor: ew-resize` or `ns-resize` at the end of the part it ends in.
- **The start stays.** To begin earlier, move the event and make it longer.

### A drag at the edge

The list scrolls while an event or its end is held near its edge, clear of the strip of whole days. The page's own scroll is the browser's.

### Several at once

With `multiple`, Ctrl or Cmd and a press picks an event, Shift and a press all from the last one to it, in the order of your list. By keys: Space on a link (Ctrl+Space on a button; macOS may keep that one for itself), Shift with Up and Down, Ctrl+A for all on show, Escape to let go. The mouse draws a box from the empty part of a day without hours; it picks what is on show and does not scroll the list. A drag or Ctrl+X of a picked event takes them all, and `schedulermove` has the held one first in `items`.

- **A press that picks opens no tab**: with `multiple` that is the middle button or the context menu.
- **For a finger, write a Select mode or checkboxes**: `scheduler.pick(items)` picks exactly those. `schedulerpick` says what is picked after each change of the user's.
- **The picks are your nodes.** An event rendered anew, hidden, or no longer on show is not picked any more, and `schedulerpick` says so with the reason `script`; pick the new node.
- **Picked events next to each other** can be drawn as one: `data-vera-picked` says `start`, `middle` or `end` of such a row, and `start end` for one alone. Next to each other is in a day's list of yours, hidden ones passed over; an event's later parts each say `start end`. Ask for `[data-vera-picked~="start"]`.
- **To take some and refuse others**, cancel the event and write the ones you allow: `event.preventDefault(); move(event.detail.items.filter(mayGo))`. What is said is then yours.
- **`to` is one place for all**: five picked and dropped on Friday are all on Friday. To keep the days between them, shift each by what the held one went:
  ```js
  import { isoOf, parseDay } from '@vera-components/scheduler/views';

  scheduler.addEventListener('schedulermove', ({ detail: { items, from, to } }) => {
    const by = parseDay(to.day) - parseDay(from[0].day);
    items.forEach((item, at) => move(item, isoOf(parseDay(from[at].day) + by)));
  });
  ```
- **The image under the pointer is the held event's alone**: the engine draws it. Show the count of `schedulerpick` on the page.

`scheduler.unavailable = (date) => date < today` closes days: no move, no drop, no choice, and no event made to end there.

In the month the links and buttons in your events get `tabindex="-1"`, also those that come later, and what was there comes back when the view changes or the element goes. The other views write none.

A list may come after the element, or take another's place. One replaced while the focus is in it may lose the focus.

## Keys in the month

One tab stop, a day. The arrows walk the days, past the end into the next month; Home and End the week; Page Up and Page Down a month. Enter goes into a day's events, Up and Down between them, and Escape comes out. With `selectable`, Enter on an empty day fires `schedulerselect`, as a press on the empty part of any day does, and so does a button in each day ("New event, Thursday, December 3, 2026"), which is how a screen reader's user and a finger get there: open your form.

**There is no grid role.** A screen reader hears a list of days under headings, and reads it with its own keys. A day's name has its date, how many events begin on it and how many go on from before. An event is out of the count with `hidden`, not by a style.

**Not tested: no screen reader was run on any of this.**

In a narrow place seven columns serve nobody: set `view="agenda"` there.

## A week and a day with hours

<!-- recipe -->
```js
import '@vera-components/scheduler';
import { day, week } from '@vera-components/scheduler/week';

const scheduler = document.createElement('vera-scheduler');
scheduler.views = { week, day };
scheduler.setAttribute('view', 'week');
scheduler.innerHTML = '<ol><li data-day="2026-12-03"><h3>3 December</h3><ul><li data-start="09:00" data-end="10:30"><a href="/e/1">Stand-up</a></li></ul></li></ol>';
document.body.append(scheduler);
```

The same markup. An event with a `data-start` stands at its time; those at one time share the width; one shorter than half an hour, or with no end, is drawn as half an hour. Whole days stand in a strip on top. All 24 hours are there; `from` is the hour it opens at, and `from` to `to` is how high it is, up to 80% of the window. A whole day's event over several days is one bar in the strip; one with a time goes on in each later day. An event is put where its start is dragged to, wherever it was taken. Times go by half hours, by a press, a drag and the arrows. The list scrolls by itself; give it another height with a rule of yours on `vera-scheduler > ol`. `--vera-scheduler-hour` is an hour's height (`3rem`) and `--vera-scheduler-row` a bar's, in the month too (`1.6rem`).

**Your own keys.** A `keydown` listener of yours on the list runs first, and the element leaves a key alone once you called `preventDefault()`: Enter on a day for a menu of yours, say.

## A view of your own

`scheduler.views = { fortnight }`, then `view="fortnight"`. Make the view once, outside a render: a new object is a new view, and is served again. The type and the arithmetic are in `@vera-components/scheduler/views`, and the month is written against the same type. `MONTH` and `AGENDA` there are the spans of our own two views (the days they show, their step and their label), for a view of yours over the same days; `daysBetween(from, to)` is every day from one to the other, both with it, as `YYYY-MM-DD`.

<!-- recipe -->
```js
import { weekStart } from '@vera-components/scheduler/views';

const fortnight = {
  single: true,
  range: (day, rules) => [weekStart(day, rules), weekStart(day, rules) + 13],
  step: (day, by) => day + by * 14,
  serve: ({ days }) => ({
    placeAt: (x, y) => {
      const under = document.elementFromPoint(x, y);
      const found = days.find(({ item }) => item.contains(under));
      return found ? { day: found.day, time: null, lane: null } : null;
    },
    rectOf: ({ day }) => days.find((each) => each.day === day)?.item.getBoundingClientRect() ?? null,
    next: () => null,
    refresh: () => {},
    release: () => {},
  }),
};
if (fortnight.range(20425, { first: 1 })[0] !== 20423) throw new Error('not a Monday');
```

A day is its number from 1970-01-01 (`parseDay`, `isoOf`). `serve` is given the days of the range in order, writes classes and properties of its own, and moves no node; keys, drags, what is said and the events are the element's. Style it by `[data-vera-view="fortnight"]`.

## As one file you can edit

`@vera-components/scheduler/kit` is `<vera-scheduler>` as one readable file, `kit/vera-scheduler.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/scheduler/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/scheduler/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-scheduler>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/scheduler/behavior` and `@vera-components/scheduler/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/scheduler` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.

---
title: Scheduler
entry-id: vercschedu
entry-type: component
status: published
summary: A calendar that shows events by month, by week or as a list.
package: scheduler
---
## Write it

Write the days that have events, in order, each with its own list.

```html
<vera-scheduler date="2026-12-03" movable aria-label="Posts">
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
</vera-scheduler>
```

- The empty days are added for you.
- `date` is a day in the month to show. Without it, that is today.
- An event with no `data-start` takes the whole day. If `data-end` is a date, that day is the event's last.
- Times belong to no time zone.

`view="agenda"` shows a list, which suits a narrow screen.

## Let people move events

With `movable`, people can drag an event. The scheduler moves nothing itself: it sends `schedulermove`, and your code changes the data and draws the event again. Here `move` is your own function.

```js
scheduler.addEventListener('schedulermove', ({ detail: { items, to } }) => {
  items.forEach((item) => move(item, to.day));
});
```

`to.time` is null in the month, where an event keeps its time.

Dragging is hard on a phone, so add a date field and a button that calls `scheduler.moveTo([item], { day: field.value })`.

## Take events from a list outside

Let people drag something onto the calendar, such as a draft with no date yet. The scheduler needs `movable`, and the thing they drag needs `draggable="true"`. Here `draft` is that element, and `plan` is your own function.

```js
draft.addEventListener('dragstart', (event) => scheduler.takeDrag(event, { id: 7 }));
scheduler.addEventListener('schedulerdrop', ({ detail: { data, to } }) => plan(data.id, to.day, to.time));
```

`data` is what you gave to `takeDrag`. As with a move, your code adds the event.

## Load other days

`schedulerrange` comes when someone goes to other days. `detail.from` and `detail.to` are the first and last day on show.

## Show a week with hours

```js
import { day, week } from '@vera-components/scheduler/week';

scheduler.views = { week, day };
scheduler.setAttribute('view', 'week');
```

## Know the keys

In the month, the arrows walk the days, Enter goes into a day and Escape comes out. With `movable`, Ctrl+X takes an event and Enter on another day puts it there.

## Let people add and resize

`selectable` sends `schedulerselect` when someone picks an empty place. `resizable` sends `schedulerresize` when they drag an event's end. Both leave the change to you.

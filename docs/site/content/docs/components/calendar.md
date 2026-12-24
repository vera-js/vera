---
title: Calendar
entry-id: veracalend
entry-type: component
status: published
summary: A month that is always in view, for choosing a day, a range or several days.
package: calendar
---
## Write it

```html
<vera-calendar aria-label="Departure" name="departure" value="2026-12-16" min="2026-12-07"></vera-calendar>
```

- `value` is the chosen day, written year, month, day. Leave it out to begin with nothing chosen.
- In a form, it is sent under `name`.
- The names of the months and days, and the first day of the week, follow the page's `lang`.

It is empty until the script runs. For a field that opens a calendar, use a [date picker](/docs/components/date-picker).

## Know which day was chosen

```js
document.querySelector('vera-calendar').addEventListener('change', (event) => console.log(event.target.value));
```

Setting `value` in your code sends no event.

## Choose a range, or several days

`selection="range"` takes a first and a last day. `selection="multiple"` adds a day at each press, and a second press on a day takes it out.

```html
<vera-calendar aria-label="Stay" selection="range" name="stay" value="2026-12-07/2026-12-12"></vera-calendar>
```

- A range's `value` is its two days with a slash between them. Several days have spaces between them. The form sends that text as it is.
- The two days can be pressed in either order. Nothing changes until the second press, and `change` comes then.
- A range never covers a day that can't be chosen. A press past such a day starts a new range there.

## Block some days

`min` and `max` are the first and last day people can choose. For other days, set `unavailable` to a function that gets each date as text.

```js
calendar.unavailable = (date) => booked.has(date);
```

Keep the function quick, because it runs each time the calendar is drawn. Set a new function when your data changes.

These limits stop a press, not your code. A `value` outside them is still shown and sent, so check it on your server.

## Put a note on a day

Set `note` to a function that gets each date as text. Return a few characters to show under the number, and a label that says what they mean. Return `null` for a day with no note.

```js
calendar.note = (date) => (posts.has(date) ? { text: '••', label: `${posts.get(date)} posts` } : null);
```

Leave out `text` to show a dot. Screen readers read the label after the date, so always give one.

## Show several months

`months` shows up to 12 months side by side. They wrap where there is no room.

```html
<vera-calendar aria-label="Stay" selection="range" months="2" month="2026-12"></vera-calendar>
```

`month` is the first of them, and the buttons move them all by one. To load data for the days in view, listen for `calendarmonth`. It comes when someone moves to another month, with the first one in `detail.month`.

## Go to a month or year far away

`month-menus` puts a list of months and a list of years in place of the title. Use it for a birthday, for example.

```html
<vera-calendar aria-label="Date of birth" month-menus min="1920-01-01" max="2026-12-31"></vera-calendar>
```

The years go from `min` to `max`, so give both. Without `min` they go a hundred years back, and without `max` ten years on.

## Use it from the keyboard

- The arrow keys move by a day or a week.
- Home and End go to the start and end of the week.
- Page Up and Page Down move by a month, and with Shift by a year.
- Enter or Space chooses the day.
- Escape gives up a range that has only its first day.

## Start the week on Monday

`first-day` sets the first day of the week, whatever the language says. `month` is the month it shows.

```html
<vera-calendar aria-label="Week" month="2027-02" first-day="mon"></vera-calendar>
```

## Show week numbers

`week-numbers` begins each row with its number. These are ISO 8601 weeks: they start on Monday, and week 1 is the one with the year's first Thursday.

## Use another language

Everything follows `lang` except the names of two buttons. Set those with `previous-label` and `next-label`.

## Know the limits

It has no `required`, and it shows the Gregorian calendar only.

---
title: Calendar
entry-id: veracalend
entry-type: component
status: published
summary: A month that is always in view, for choosing one day.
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

## Use it from the keyboard

- The arrow keys move by a day or a week.
- Home and End go to the start and end of the week.
- Page Up and Page Down move by a month, and with Shift by a year.
- Enter or Space chooses the day.

## Start the week on Monday

`first-day` sets the first day of the week, whatever the language says. `month` is the month it shows.

```html
<vera-calendar aria-label="Week" month="2027-02" first-day="mon"></vera-calendar>
```

## Use another language

Everything follows `lang` except the names of two buttons. Set those with `previous-label` and `next-label`.

## Know the limits

It shows one month and picks one day. It has no `required`.

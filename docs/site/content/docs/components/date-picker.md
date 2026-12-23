---
title: Date picker
entry-id: veradatepi
entry-type: component
status: published
summary: A date field with a calendar that opens beside it.
package: date-picker
---
## Write it

Put your own `<input type="date">` and its label inside `<vera-date-picker>`.

```html
<vera-date-picker>
  <label>Departure <input type="date" name="departure" min="2026-12-07" required></label>
</vera-date-picker>
```

- It adds a button that opens the calendar. People can still type the date.
- The input is your form's field. Its value is always written as `2026-12-16`, whatever the page's language.
- Put the `<label>` around the input only, not around the whole element.

For a date that people know by heart, such as a birthday, use the input alone. A calendar only slows them down.

## Know when the date changes

Listen to the input, as you would without the calendar.

```js
document.querySelector('input').addEventListener('change', (event) => console.log(event.target.value));
```

## Limit the dates

Set `min` and `max` on the input. The calendar doesn't offer days outside them, and the browser refuses them when they are typed.

## Use it from the keyboard

- Space or F4 in the field opens the calendar.
- The arrow keys move by a day or a week. Page Up and Page Down move by a month.
- Enter chooses the day, and Escape closes without a change.

## Set up the calendar yourself

Write the popup as a direct child, with a [calendar](/docs/components/calendar) in it. You can start the week on another day, or add a note.

```html
<vera-date-picker trigger-label="Open calendar">
  <label>Week <input type="date" name="week" value="2026-12-16"></label>
  <div data-vera-part="popup" popover>
    <vera-calendar first-day="mon"></vera-calendar>
    <p>We deliver from Monday.</p>
  </div>
</vera-date-picker>
```

`trigger-label` is the first part of the button's name. Without it, that is "Choose date".

## Know the limits

- It picks one date. There is no time and no start and end.
- The browser writes the date in the field in its own language. The calendar uses the page's `lang`, so the two can differ.
- Firefox may show a calendar button of its own beside this one.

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

## Ask for a start and an end

Put two date inputs in it. One calendar opens for both, and two presses in it write both.

```html
<vera-date-picker>
  <label>Arrival <input type="date" name="arrival"></label>
  <label>Departure <input type="date" name="departure"></label>
</vera-date-picker>
```

- Each input sends its own `change`, after both are written.
- The calendar takes `min` from the first input and `max` from the second.
- Someone can type an end that is before the start. Check that where you check the form.

## Ask for a time too

Use an `<input type="datetime-local">`. The calendar changes the day, and people type the time in the field.

```html
<vera-date-picker>
  <label>Pickup <input type="datetime-local" name="pickup"></label>
</vera-date-picker>
```

If the field has no time yet, the calendar writes 00:00, or the closest time that `min` and `max` allow.

## Add a clear button

`clear-label="Clear"` puts a button with that word under the calendar. It empties the field, or both fields of a range, and closes the calendar.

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

For a clear button in your own popup, write `<button type="button" data-vera-part="clear">` where you want it.

## Offer ready dates

Write buttons marked `preset` in your own popup. A press writes their dates and closes it.

```html
<vera-date-picker>
  <label>From <input type="date" name="from"></label>
  <label>To <input type="date" name="to"></label>
  <div data-vera-part="popup" popover>
    <button type="button" data-vera-part="preset" value="today-6/today">Last 7 days</button>
    <vera-calendar months="2"></vera-calendar>
  </div>
</vera-date-picker>
```

- `value` is a date, `today`, or `today` with days added or taken, such as `today+7`. For a range, write two with a slash between them.
- A button whose dates are outside `min` and `max` does nothing.
- The calendar's `unavailable` isn't asked, so don't offer days that it blocks.

## Know the limits

- The browser writes the date in the field in its own language. The calendar uses the page's `lang`, so the two can differ.
- Firefox may show a calendar button of its own beside this one.

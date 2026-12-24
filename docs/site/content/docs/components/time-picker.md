---
title: Time picker
entry-id: verctimepi
entry-type: component
status: published
summary: A list of times to choose from, for your own time field.
package: time-picker
---
## Write it

Put your own `<input type="time">` and its label inside `<vera-time-picker>`.

```html
<vera-time-picker interval="15">
  <label>Start <input type="time" name="start" min="08:00" max="18:00" required></label>
</vera-time-picker>
```

- A button beside the input opens the list.
- `interval` is the minutes between two times. It is 30 without it.
- The times go from `min` to `max`. If `min` is later than `max`, they pass midnight.
- People can still type any time that the input allows.

Keep the `<label>` inside the element. Around it, the button's words become part of the input's name.

## Read the time

The input holds the value, in the form `14:30`. Listen for its `change`.

```js
document.querySelector('input').addEventListener('change', (event) => console.log(event.target.value));
```

## Offer the time it is

`now-label="Now"` puts a row with that word first. It writes the time on the person's own clock when they choose it.

```html
<vera-time-picker now-label="Now"><label>Left at <input type="time" name="left"></label></vera-time-picker>
```

If `step` refuses that minute, it writes the nearest time in the list. Outside `min` and `max` the row shows, but can't be chosen. It doesn't show beside times of your own.

## Offer your own times

Point the input's `list` at a `<datalist>`. A `disabled` option shows, but can't be chosen.

```html
<vera-time-picker>
  <label>Slot <input type="time" name="slot" list="slots"></label>
  <datalist id="slots">
    <option value="09:15" label="9:15, early"></option>
    <option value="10:40" disabled></option>
    <option value="13:05"></option>
  </datalist>
</vera-time-picker>
```

- A `label` takes the place of the time, so write the time in it.
- Someone can still type a time that is taken. Check it on your server.

## Know the keys

- Space, F4 or Alt+Down in the input opens the list.
- The arrow keys move, and typing "14" goes to that time.
- Enter chooses. Escape closes the list and changes nothing.

## Choose 12 or 24 hours

The list follows the browser's language, not the page's. `hour-cycle="h23"` or `hour-cycle="h12"` sets it. This changes only the list, since the browser draws the input.

## Know what it can't do

The list has no seconds. `step` on the input is in seconds, and the list leaves out times that `step` refuses. If no time is left, the list doesn't open.

For a day, use a [date picker](/docs/components/date-picker).

# @vera-components/time-picker

A list of times for your own `<input type="time">`, by a mark on the box around it. A button opens it under the input, a chosen time is written to the input as a user's edit, and the form, the validity and the typing stay the platform's. The tag, `<vera-time-picker>`, does the same in the box's place.

<!-- recipe -->
```js
import '@vera-components/time-picker/plain';
// and <link rel="stylesheet" href="…/time-picker.css">

document.body.innerHTML = `
  <div data-vera-time-picker data-vera-interval="15">
    <label>Start <input type="time" name="start" min="08:00" max="18:00" required></label>
  </div>`;
document.querySelector('input').addEventListener('change', (event) => console.log(event.target.value));
```

## On your own box

The import needs no core, and serves a box a frame after it is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), a box is served only as the focus or a press comes to it: call `adopt(document)`, from the same import, after you add one. Link `time-picker.css`: without it the list has no place and no look. A `<link>` in the document does not reach into a shadow root: put one in the root, and call `adopt(root)`.

| `<vera-time-picker>` | On your own box |
| --- | --- |
| `<vera-time-picker>` around the input | `data-vera-time-picker` on your own element around it |
| `interval`, `hour-cycle` | `data-vera-interval`, `data-vera-hour-cycle` |
| `now-label`, `clear-label`, `trigger-label` | `data-vera-now-label`, `data-vera-clear-label`, `data-vera-trigger-label` |
| the look, adopted by the element | `time-picker.css`, which you link |
| works in any shadow root | call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

With no script the input is there and works. An exact minute that is not in the list is typed in the input.

**The input is the one truth.** Read its `value` (`HH:MM`), listen to its `input` and `change`, and set `min`, `max`, `step`,
`required`, `disabled` and `readonly` on it. While the list is open it follows typing, the input's attributes and a reset; a
script's write to `value` alone is seen at the next opening. A disabled or read-only input never opens it.

**The times** are made at each opening, one each `interval` minutes (30 where it is absent or not a positive number), from
`min` to `max`. Without a `min` they start at midnight, or, where `step` is more than a minute, count from the `value`
attribute as the platform does. A `min` later than `max` passes midnight, as it does in the platform.
A time that the input's own `step` refuses is left out. Seconds are not offered, so a value with seconds is none of the
times, and stays until somebody chooses. With no time to offer, the list does not open.

**Now.** `now-label="Now"` puts a row with that word first. It writes the reader's own time, by their clock, read when it is
chosen: the minute, or the nearest time in the list where `step` refuses that minute. Outside `min` and `max` it is shown and cannot be chosen.
It is not shown beside slots of your own.

**Clear.** `clear-label="Clear"` puts a row with that word before the times, after the one for now. It empties the input, as a user's edit does, and closes. It is shown and cannot be chosen
while the input is empty, never has the focus at the opening, and stands before your own slots too.

**Typing "6:20 am"**, with a list that opens at a press and narrows, is a combobox over a hidden time input: the README of `@vera-components/combobox` has the code.

**Your own slots** are a `<datalist>`, as the platform has them. The input's `list` attribute is off while the element serves
it, so there are not two lists, and comes back when the element goes:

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

A `label` replaces the time that is shown, so put the time in it. A `disabled` option is shown and cannot be chosen; the arrows
still reach it, so a screen reader can say it is there. An option outside `min`, `max` and `step` is left out, and so is one
whose value is not `HH:MM`. Your options are read at each opening; while it is open, a change is seen if the `<datalist>` is inside the element.
The input does not know a taken slot: a time typed there is yours to check.

| Key | In | Does |
| --- | --- | --- |
| Space, F4, Alt+Down | the input | opens the list; the key is canceled, so the engine's own picker should not open (not tested) |
| Enter, Space | the button | opens the list, or closes it |
| Up, Down, Home, End | the list | move; nothing is chosen |
| letters and digits | the list | go to the next time whose words, or whose `HH:MM`, start so: "14" and "2" both find 2:00 PM |
| Enter, Space | a time | writes it to the input and closes |
| Escape | the list | closes; nothing changes |

In a 24-hour list "22" finds 22:00. In a 12-hour one it goes to the next time that starts with 2: type "22:".

Focus goes to the input's own time, else to the nearest one, which is not selected (of two as near, the earlier), else to the
first. It comes back to the button, or to the input when a key there opened it. The rest of the press that chose is canceled, so a
held Enter does not submit the form. A press outside, or focus leaving the element, closes it and focus is not taken back.

**The clock.** The list is written in the browser's language, as the input beside it is, not in the page's. An input may
follow a switch of the system's that a page cannot read, so the two can still differ: `hour-cycle="h23"` or `hour-cycle="h12"` sets the list's.

**Words.** The button and the list are called "Choose time" and the input's label: "Choose time, Start". `trigger-label` replaces
the first part. A `<button data-vera-part="trigger">` of yours is used in place of ours, and you name it. Leave its `type` out or write `button`: a submit button
does not open a popover. Put the `<label>`
inside the element, or use `for`: with a label around the whole element, the button's words are part of the input's name.

**The engine's own picker.** The look hides its button by `::-webkit-calendar-picker-indicator`. An engine that has another kind
keeps it, beside ours. A tap on the input is left to the engine, and our button opens the list. None of this is tested yet.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the element drops it, and keeps the placement.

**With no look of ours.** `import '@vera-components/time-picker/structure'` in place of `@vera-components/time-picker` registers the same element with the list of times, the keys and the words, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/time-picker/time-picker.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** `[data-vera-part="option"][aria-selected="true"]` for the chosen time and `[aria-disabled="true"]` for one that cannot be chosen, since nothing else shows either, and the row with the focus, which the engine need not mark after a press. The button's size and edge, unless it is a button of yours, and how it shows while it is `:disabled`. A row under the pointer, `:hover`. A background and an edge for the list. Rows at least 24 CSS px high. Under forced colors a background is not drawn, so show the chosen time by weight, a mark or an edge too.

**`./element`** registers nothing: `defineAs('my-time-picker')` registers it under your tag.

**Not in this version:** seconds, columns, a clock face, durations, a range, time zones. **Not tested:** any screen reader,
voice control, Safari itself, a phone. The rows for the three engines run on Playwright's Chromium, Firefox and WebKit, on Windows.

## The tag, `<vera-time-picker>`

```js
import '@vera-components/time-picker';

document.body.innerHTML = `
  <vera-time-picker interval="15">
    <label>Start <input type="time" name="start" min="08:00" max="18:00" required></label>
  </vera-time-picker>`;
document.querySelector('input').addEventListener('change', (event) => console.log(event.target.value));
```

## As one file you can edit

`@vera-components/time-picker/kit` is `<vera-time-picker>` as one readable file, `kit/vera-time-picker.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/time-picker/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/time-picker/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-time-picker>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/roving-focus`, `@verajs/hooks/typeahead`, `@verajs/styles`, `@vera-components/time-picker/behavior` and `@vera-components/time-picker/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/time-picker` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.

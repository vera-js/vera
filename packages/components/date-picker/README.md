# @vera-components/date-picker

A calendar for your own `<input type="date">`, by a mark on the box around it. A button opens it under the input, a chosen day is written to the input as a user's edit, and the form, the validity and the typing stay the platform's. The tag, `<vera-date-picker>`, does the same in the box's place.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/date-picker/plain';
// and <link rel="stylesheet" href="…/date-picker.css">

wire([renderer]);
document.body.innerHTML = `
  <div data-vera-date-picker>
    <label>Departure <input type="date" name="departure" min="2026-12-07" required></label>
  </div>`;
document.querySelector('input').addEventListener('change', (event) => console.log(event.target.value));
```

## On your own box

A box is served a frame after it is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), a box is served only as the focus or a press comes to it: call `adopt(document)`, from the same import, after you add one. Link `date-picker.css`: without it the calendar has no place and the button no look. A `<link>` in the document does not reach into a shadow root: put one in the root, and call `adopt(root)`. The calendar in the popover is `<vera-calendar>`, an element of ours: `./plain` imports it, and it brings its own look.

| `<vera-date-picker>` | On your own box |
| --- | --- |
| `<vera-date-picker>` around the input | `data-vera-date-picker` on your own element around it |
| `trigger-label`, `clear-label` | `data-vera-trigger-label`, `data-vera-clear-label` |
| the look, adopted by the element | `date-picker.css`, which you link |
| works in any shadow root | call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

Its calendar is drawn, so it needs the renderer. Where the box is in the page's HTML already, put the `wire` line in a file
of its own and import that file first: imports run before the lines under them.

With no script the input is there and works. For a date people know, such as a birthday, a calendar is in the way: use
the input alone, or three text fields as GOV.UK does.

**The input is the one truth.** Read its `value`, listen to its `input` and `change`, and set `min`, `max`, `required`,
`disabled` and `readonly` on it. The calendar is filled from it each time it opens, so a value a script wrote is shown. While
it is open it follows typing, the input's attributes and a reset; a script's write to `value` alone is seen at the next
opening. `min` and `max` also limit the calendar; `step` does not. A disabled or read-only input never opens it.

**The date is shown in two languages, if your page's is not the browser's**: the engine writes the input in the browser's own
language, and the calendar follows the nearest `lang`. The submitted value is `YYYY-MM-DD` either way.

**A range** is two date inputs: its first day and its last. One button after them opens one calendar for both, and two presses
write both, each input told of its own change after both are written. `min` is read from the first and `max` from the second.

```html
<vera-date-picker>
  <label>Arrival <input type="date" name="arrival"></label>
  <label>Departure <input type="date" name="departure"></label>
</vera-date-picker>
```

A last day typed before the first is not refused, by the platform or here: check it where you check the form. For two months
side by side, write the calendar yourself with `months="2"` (below).

**A time.** Write `<input type="datetime-local">`: the calendar changes its day and leaves its time, which is typed in the input.
With no time yet it writes 00:00, or the time in `min` or `max` where that day would be past it. In a range on one day, an end
earlier than the start is raised to it.

**A clear button.** `clear-label="Clear"` puts a button with that word under the calendar. It empties the input, or both of a
range, as a user's edit does, and closes. In your own popover, write `<button type="button" data-vera-part="clear">` where you
want it instead. It is disabled while there is nothing to clear, and stays so if you disabled it.

**Presets** are buttons of yours in your own popover, each with its days in `value`: a date, `today`, or `today` with days added
or taken; for a range two with a slash between.

```html
<div data-vera-part="popup" popover>
  <button type="button" data-vera-part="preset" value="today-6/today">Last 7 days</button>
  <vera-calendar></vera-calendar>
</div>
```

A press writes them and closes. One outside `min` and `max` is `aria-disabled` and does nothing; so does one you wrote `aria-disabled="true"` on. The calendar's `unavailable` is not asked:
the days are yours. Today is the reader's own, read at the press.

| Key | In | Does |
| --- | --- | --- |
| Space, F4, Alt+Down | the input | opens the calendar; the key is canceled, so the engine's own picker should not open (not tested) |
| Enter, Space | the button | opens the calendar, or closes it |
| the calendar's keys | the calendar | move, as `@vera-components/calendar` says |
| Enter, Space | a day | writes it to the input and closes |
| Escape | the calendar | closes; nothing changes |

Focus goes to the chosen day, else to the calendar's tab stop, and comes back to the button, or to the input when a key
there opened it. A press outside, or focus leaving the element, closes it and focus is not taken back.

**A day refused or canceled** leaves it open. `beforecalendarselect` bubbles from the calendar and can be canceled. The
calendar's own `input` and `change` stop at the popover, so the element and a form around it hear each once, from the input.

**Your own popover**, to set up the calendar or put something beside it. Write it as a child of the element, with the
`popover` attribute, so nothing shows before the script:

```html
<vera-date-picker>
  <label>Delivery <input type="date" name="delivery"></label>
  <div data-vera-part="popup" popover>
    <vera-calendar first-day="mon" previous-label="Mois précédent" next-label="Mois suivant"></vera-calendar>
    <p>We deliver on weekdays.</p>
  </div>
</vera-date-picker>
```

Its `unavailable` function works as ever, but the input does not know it: a day typed there is yours to check. `min` and `max`
on the calendar are overwritten by the input's. A `<button data-vera-part="trigger">` of yours is used too, and you name it.

**Words.** The button and the calendar are called "Choose date" and the input's label: "Choose date, Departure".
`trigger-label` replaces the first part. A `<label>` goes around the input alone, or points at it with `for`: around the
whole element it would hold our button too, and the button's name would be read in the input's.

**The engine's own picker.** The look hides its button by `::-webkit-calendar-picker-indicator`. Firefox documents no way to hide its own, so
expect two there. Safari on a Mac may open its own calendar at a press in the field, whatever is hidden. A tap on the input is left to the engine, and our button opens ours. None of this is tested yet.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the element drops it, and keeps the placement.
In a part of the page that runs the other way than the page, other rules of the sheet place the popup, and those have a specificity of their own.

**With no look of ours.** `import '@vera-components/date-picker/structure'` in place of `@vera-components/date-picker` registers the same element with the button, the popup and its place, the keys and the ranges, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/date-picker/date-picker.css`. The calendar in it has no look either: it is `@vera-components/calendar/structure`, and `@vera-components/calendar/calendar.css` is its look. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** a size to press: with a reset and no padding of yours a button is as small as its text, and WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough. The chosen day and the rest of the calendar, as the README of `@vera-components/calendar` lists them.

**`./element`** registers nothing: import `@vera-components/calendar` beside it.

**Typing "Oct 3"**, and showing "Sat, Oct 3, 2026", is a text field with a calendar over a hidden date input: the README of `@vera-components/calendar` has the code. **Not tested:** any screen reader,
voice control, Safari itself, a phone. The rows for the three engines run on Playwright's Chromium, Firefox and WebKit, on Windows.

## The tag, `<vera-date-picker>`

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/date-picker';

wire([renderer]);
document.body.innerHTML = `
  <vera-date-picker>
    <label>Departure <input type="date" name="departure" min="2026-12-07" required></label>
  </vera-date-picker>`;
document.querySelector('input').addEventListener('change', (event) => console.log(event.target.value));
```

## As one file you can edit

`@vera-components/date-picker/kit` is `<vera-date-picker>` as one readable file, `kit/vera-date-picker.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/date-picker/behavior`. Import it as it is, or copy it into your project and change it there. It imports the same file of what it uses: `@vera-components/calendar/kit`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

```js
import './wiring.js';
import '@vera-components/date-picker/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-date-picker>` that is in the
page's HTML already would be there without its look, or empty.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/renderer`, `@verajs/styles`, `@vera-components/date-picker/behavior`, `@vera-components/date-picker/kit`, `@vera-components/calendar/behavior` and `@vera-components/calendar/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/date-picker` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.

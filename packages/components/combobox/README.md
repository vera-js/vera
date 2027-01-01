# @vera-components/combobox

A text field with suggestions, by a mark on the box around your own `<input list>` and `<datalist>`. What is submitted is the text. The tag,
`<vera-combobox>`, does the same in the box's place.

<!-- recipe -->
```js
import '@vera-components/combobox/plain';

document.body.innerHTML = `
  <div data-vera-combobox>
    <label>City <input name="city" list="cities"></label>
    <datalist id="cities"><option>Oslo</option><option value="Paris">France</option></datalist>
  </div>`;
document.querySelector('[data-vera-combobox]').addEventListener('comboboxselect', (event) => console.log(event.detail.value));
```

## On your own box

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/combobox/dist/vera-combobox.css" />`, or import `@vera-components/combobox/combobox.css` with a
bundler. The import adds the rest, with no core, a frame after the box is added, or as the focus or a press comes to it. Until then, and with no script, the list is the platform's own.

| `<vera-combobox>` | On your own box |
| --- | --- |
| around the input | `data-vera-combobox` on a `<div>`, or any element of yours that is around it. Not on the `<label>`: the list opens inside, and its rows would be in the input's name |
| `filter`, `start-at` | `data-vera-filter`, `data-vera-start-at` |
| `strict`, `auto-highlight`, `complete-inline` | `data-vera-strict`, `data-vera-auto-highlight`, `data-vera-complete-inline`. `"false"` is none of them, as a framework writes it |
| `count-label` and every other word | the same with `data-vera-` before it: `data-vera-count-label` |
| `data-value` on an `<li>` of your own | `data-vera-value` |
| the events, from the element | the same, from the box |
| `data-vera-look="none"`, `data-vera-part` on what is yours | the same |
| works in any shadow root | link `combobox.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

**When to use `<vera-select>` instead:** when the user must choose one of known options, or what is submitted is not what
is read (a country's code for its name). Here any text is allowed, and the suggestions only help to write it.

**With no script** it is the platform's own field, as it is in an engine with no popovers. Not every engine draws a datalist:
Firefox for Android shows none, so there it is a plain text field. While the element serves the input, the `list`
attribute is off, so that one list opens; it is put back when the element leaves, and one a framework writes again is
followed. The datalist may come later, change, or be replaced.

**What is found**: suggestions whose value or label hold each word of the text, anywhere and in any word order. They are shown in your order. Case and marks are left out of the comparison,
in the language of the nearest `lang`: `sao` finds "São Paulo". That errs towards one suggestion too many: in Swedish, `a`
also finds "å". "ß" is not found by `ss`. At most 100 are drawn, and a last line says "100 of 412".

**Enter submits what was typed while nothing is active**, the list open or not, as in any text field. Nothing is active
until the user presses an arrow. With `auto-highlight` the first match becomes active half a second after forward typing, and then
**Enter takes it in place of what was typed**: use it only where that is what people expect.

**`complete-inline`** completes the text itself: after `os`, the input holds `oslo` with `lo` selected, so the next letter replaces it. It adds the rest of
the first shown suggestion whose value starts with the text, case and marks aside, and what was typed stays as typed (`sao` becomes `sao Paulo`).
Only after a letter typed at the end: never after a deletion, a paste or in a composition (so not under a phone's keyboard that composes each word),
from a disabled option, past `maxlength`, in an `<input type="email">` (its caret cannot be read), or under `strict` where the completed text would be refused.
The field holds what it shows, so **the added text is submitted**: use it only where the suggestions are what people mean to write.

| With the added text still selected | |
| --- | --- |
| Enter | keeps it, and is the form's: what is submitted is the whole text in the input |
| Tab, a press elsewhere, any blur | keep it; the platform's `change` comes then, once |
| Left, Right, Home, End, a press in the input | keep it, and move the caret |
| Escape | drops it and closes the list: the text is as typed again |
| Backspace, Delete | drop it, as any selected text |

The letter has its own `input` event, with the text as typed; the added text is an edit of its own, a task later, with one `input` more, and so is dropping it by
Escape. The list stays the typed text's. A page that filters by itself listens on `<vera-combobox>`, not on the input, and asks for
`input.value.slice(0, input.selectionStart)`: at both events that is the typed text. An answer that comes later completes nothing until the next letter.
What one undo takes back, the added text alone or the typing with it, is not measured.

With `auto-highlight` too, the row that becomes active is the one the text was completed from, and Enter then takes it as a choice, with its own capitals and marks.

| Key | Does |
| --- | --- |
| Down, Up | opens the list, and moves: first to the row that is the field's own text, where there is one, and from the last row through the input to the first |
| Alt+Down, Alt+Up | opens without moving, closes |
| Enter | takes the active row; with none active, it is the form's |
| Escape | closes the list; closed, it is the field's or the dialog's around it |
| Tab | closes, and leaves the text as it is |
| Left, Right, Home, End | the caret's; nothing is active any more |

A press on the input opens the list too; one on its label only focuses the input. A list that opens with the input's own text among its values is scrolled to that row, which is not active: the first Down or Up makes it so, and the next moves on from it. Once something is typed, the arrows start from the input again, until the list closes. A disabled `<option>` is shown and can be reached, and cannot be chosen. Keys are
left alone during a composition (an IME), and the suggestions follow the text all the same.

**`start-at="9:00 AM"`** is where the list of an empty field starts: it opens scrolled to the row of that value, and the first Down or Up goes there. It chooses nothing
and writes nothing, and a field with a text starts at its own. With no such row the list starts at its top.

**Groups**: an `<optgroup label="Europe">` around options in the datalist is a group with that heading (`role="group"`, named by the label).
The arrows go past a heading, it is not in the count, and its text is not searched; a group with no match is not shown. `disabled` on the
`<optgroup>` disables its options. One with no label adds nothing.

```html
<datalist id="stops">
  <optgroup label="Europe"><option>Oslo</option><option>Paris</option></optgroup>
  <optgroup label="Asia"><option>Osaka</option></optgroup>
</datalist>
```

HTML's rules for a datalist name no `<optgroup>`, so a validator may object; by the standard its options are still suggestions of the platform's own
list with no script. Whether an engine shows the headings there is not measured.

**An open button** is yours to write, after the label, and to name:
`<button data-vera-part="trigger" aria-label="Show cities">▾</button>`. It shows every suggestion, whatever the text, and is
not a tab stop.

**What the list is placed by**: the input, or the whole `<vera-input>` it is in. Where you draw the border around more than the input, an icon or the
open button, mark that box: the list is then under it, and as wide at least. It is an ancestor of the input, inside the element:

```html
<vera-combobox>
  <div data-vera-part="box">
    <svg aria-hidden="true">…</svg>
    <input name="city" list="cities" aria-label="City">
  </div>
  <datalist id="cities"><option>Oslo</option></datalist>
</vera-combobox>
```

**A choice** replaces the whole text as the user's own edit, so one undo brings the typed text back where the engine
keeps that edit (a value longer than `maxlength` is set by script instead, and then undo has nothing). Events, in order:

1. `beforecomboboxselect`, cancelable, detail `{ value, label, option, reason }`. `option` is your own `<option>` or row.
2. The input's own `input`.
3. `comboboxselect`, with the same detail.

There is no `change` of ours: the platform fires it when the input is left, once, as for typing. Where the value had to be set by
script, one may or may not come then, by engine: `comboboxselect` is the one to listen to.

**A page that saves on both `comboboxselect` and `change`** hears a chosen value twice, at the choice and as the input is left, so compare
with what was saved last (and set `saved` too where your own code writes the input's value):

<!-- recipe -->
```js
import '@vera-components/combobox';

document.body.innerHTML = `
  <vera-combobox>
    <label>City <input name="city" list="cities"></label>
    <datalist id="cities"><option>Oslo</option><option>Paris</option></datalist>
  </vera-combobox>`;

const combobox = document.querySelector('vera-combobox');
const input = combobox.querySelector('input');
let saved = input.value;
const save = () => {
  if (input.value === saved) return;
  saved = input.value;
  console.log('save', saved); // send it here
};
combobox.addEventListener('comboboxselect', save);
combobox.addEventListener('change', save);
```

**Rows of your own**: a list in place of the datalist, outside the `<label>`. Each `<li>` is a row, and `data-value` is its value
where its text is not. Write `popover="manual"` so that it is not shown before the script runs:

```html
<vera-combobox>
  <label>Fruit <input name="fruit"></label>
  <ul data-vera-part="list" popover="manual">
    <li data-value="apple"><b>Apple</b>, in season</li>
  </ul>
</vera-combobox>
```

Its rows are the list's own children, so it has no groups: a heading of yours (`<li role="presentation">`) is no row, and stays shown whatever
is found.

No links, buttons or fields in a row: a listbox cannot present them. The element shows and hides the rows with `hidden`, so take a row
out of the list rather than hide it.

**From a server**: `filter="none"`, and write the options again at `input`. Set `aria-busy="true"` on the datalist (or on your
own list) while you wait: the old rows stay, and a line says "Loading". The active row follows its value, not its place, and if
its value is gone nothing is active.

**Times, typed or chosen.** Start from the platform's own `<input type="time">`, and let the page put a combobox before it. The text is the reader's;
the time input goes on under it as a hidden field, with its name and the `HH:MM` that is sent. How a time is written is the page's to say, in `read` and `write`:

<!-- recipe -->
```js
import '@vera-components/combobox';

document.body.innerHTML = `
  <form>
    <label>Start <input type="time" name="start" value="18:15" required></label>
    <button>Save</button>
  </form>`;

/** "6:20 am", "6:20AM" and "6 pm" are times. "6:20" is none: it does not say which half of the day. */
const read = (text) => {
  const found = /^(0?[1-9]|1[0-2])(?::([0-5]\d))?\s*([ap])m$/i.exec(text.trim());
  if (found === null) return null;
  const hour = (Number(found[1]) % 12) + (found[3].toLowerCase() === 'p' ? 12 : 0);
  return `${String(hour).padStart(2, '0')}:${found[2] ?? '00'}`;
};
const write = (time) => {
  const [hour, minute] = time.split(':');
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`;
};

const time = document.querySelector('input[name="start"]');
const label = time.closest('label');
const text = document.createElement('input');
const list = document.createElement('datalist');
const combobox = document.createElement('vera-combobox');

const times = [];
for (let at = 8 * 60; at <= 20 * 60; at += 15) times.push(write(`${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`));
const offer = (some) => list.replaceChildren(...some.map((each) => Object.assign(document.createElement('option'), { value: each })));
const plain = (words) => words.toLowerCase().replace(/\s/g, '');

/** What is sent follows the text at each edit, so an old time is never sent under a new text. */
const settle = () => {
  const found = read(text.value);
  time.value = found ?? '';
  text.setCustomValidity(found === null && text.value !== '' ? 'Write a time with am or pm, as 6:20 am.' : '');
  return found;
};

text.defaultValue = time.value === '' ? '' : write(time.value);
text.required = time.required;
text.setAttribute('list', 'times');
list.id = 'times';
offer(times);
combobox.setAttribute('filter', 'none');
combobox.setAttribute('empty-label', 'Not in the list');

time.type = 'hidden';
time.before(text);
label.before(combobox);
combobox.append(label, list);

combobox.addEventListener('input', () => {
  settle();
  offer(times.filter((each) => plain(each).startsWith(plain(text.value))));
});
combobox.addEventListener('comboboxselect', () => offer(times));
combobox.addEventListener('change', () => {
  const found = settle();
  if (found !== null) text.value = write(found);
  offer(times);
});
/** A reset puts the text back after this event. */
time.form.addEventListener('reset', () => setTimeout(() => {
  settle();
  offer(times);
}));
```

- **The list** opens at a press in the field, with every time and scrolled to the field's own, and narrows to those that start with what is typed.
- **Why `filter="none"`:** the element's own filter looks for each typed word, so `6:20 am` finds "6:20 AM" and `6:20am` finds nothing. It would also show one
  row at a press in a field that holds a time already. Here the page filters, without the spaces.
- **A time that is not in the list** is sent as typed: `6:20am` sends `06:20`, and the text becomes "6:20 AM" when the field is left.
- **A text that `read` cannot read** sends nothing: the field is invalid, says why, and the form is not submitted. A form with `novalidate` sends an empty `start`.
- **With no script** the platform's time input is there, and sends the same `HH:MM`.
- **`min`, `max` and `step`** no longer bind once the input is hidden: put them in `read`, and check on the server, as ever.

**`strict`** makes the input invalid when a text that is no suggestion is committed. The text is never changed or cleared. Another case is valid. Your own
`setCustomValidity` message is never replaced. With no options to judge by, nothing is judged. This is the browser's check alone: check on
the server too.

**Words** are English by default: `count-label`, `more-label`, `empty-label`, `loading-label` and `strict-message`. `{total}` and `{shown}` are written in the
page's digits.

**What is written on your markup** is taken off again when the element leaves: the input's role and ARIA, `autocomplete="off"`
(unless you wrote one; browsers do not all obey it), the button's, and your own rows'.

**With no look of ours.** `import '@vera-components/combobox/structure'` in place of `@vera-components/combobox` registers the same element with the keys, the roles, the list's place and its own scrolling, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/combobox/combobox.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. It styles the list, which the element makes, once the element has run and marked its parts. The row that Enter takes is `[role="option"][aria-selected="true"]`: give it a look, since nothing else shows it. Import one of the two: the first to register the tag is the one the page has. A `display` of your own on something the element hides shows it: add `:not([hidden])`. **What is yours then:** a size to press: with a reset and no padding of yours a button is as small as its text, and WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the element drops them all. The input has
your own look, or put it in a `<vera-input>`.

**The matched letters are not marked** in a row, as MUI and React Aria leave them to you too. With rows of your own, wrap
them in `<mark>` as you write each row, on the input's `input` event.

**Not yet:** groups in a list of your own. Several values are a tag input's (`<vera-tag-input>`), which suggests
nothing yet. No screen reader and no IME has been tried.

## The tag, `<vera-combobox>`

```js
import '@vera-components/combobox';

document.body.innerHTML = `
  <vera-combobox>
    <label>City <input name="city" list="cities"></label>
    <datalist id="cities"><option>Oslo</option><option value="Paris">France</option></datalist>
  </vera-combobox>`;
document.querySelector('vera-combobox').addEventListener('comboboxselect', (event) => console.log(event.detail.value));
```

## As one file you can edit

`@vera-components/combobox/kit` is `<vera-combobox>` as one readable file, `kit/vera-combobox.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/combobox/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/combobox/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-combobox>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/anchor`, `@verajs/hooks/announce`, `@verajs/hooks/light-dismiss`, `@verajs/styles`, `@vera-components/combobox/behavior` and `@vera-components/combobox/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/combobox` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.

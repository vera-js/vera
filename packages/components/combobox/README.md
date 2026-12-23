# @vera-components/combobox

`<vera-combobox>`: a text field with suggestions, over your own `<input list>` and `<datalist>`. What is submitted is the text.

<!-- recipe -->
```js
import '@vera-components/combobox';

document.body.innerHTML = `
  <vera-combobox>
    <label>City <input name="city" list="cities"></label>
    <datalist id="cities"><option>Oslo</option><option value="Paris">France</option></datalist>
  </vera-combobox>`;
document.querySelector('vera-combobox').addEventListener('comboboxselect', (event) => console.log(event.detail.value));
```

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
| Down, Up | opens the list, and moves: from the last row through the input to the first |
| Alt+Down, Alt+Up | opens without moving, closes |
| Enter | takes the active row; with none active, it is the form's |
| Escape | closes the list; closed, it is the field's or the dialog's around it |
| Tab | closes, and leaves the text as it is |
| Left, Right, Home, End | the caret's; nothing is active any more |

A press on the input opens the list too; one on its label only focuses the input. A disabled `<option>` is shown and can be reached, and cannot be chosen. Keys are
left alone during a composition (an IME), and the suggestions follow the text all the same.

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

**A choice** replaces the whole text as the user's own edit, so one undo brings the typed text back where the engine
keeps that edit (a value longer than `maxlength` is set by script instead, and then undo has nothing). Events, in order:

1. `beforecomboboxselect`, cancelable, detail `{ value, label, option, reason }`. `option` is your own `<option>` or row.
2. The input's own `input`.
3. `comboboxselect`, with the same detail.

There is no `change` of ours: the platform fires it when the input is left, once, as for typing. Where the value had to be set by
script, one may or may not come then, by engine: `comboboxselect` is the one to listen to.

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

**`strict`** makes the input invalid when a text that is no suggestion is committed. The text is never changed or cleared. Another case is valid. Your own
`setCustomValidity` message is never replaced. With no options to judge by, nothing is judged. This is the browser's check alone: check on
the server too.

**Words** are English by default: `count-label`, `more-label`, `empty-label`, `loading-label` and `strict-message`. `{total}` and `{shown}` are written in the
page's digits.

**What is written on your markup** is taken off again when the element leaves: the input's role and ARIA, `autocomplete="off"`
(unless you wrote one; browsers do not all obey it), the button's, and your own rows'.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the element drops them all. The input has
your own look, or put it in a `<vera-input>`.

**The matched letters are not marked** in a row, as MUI and React Aria leave them to you too. With rows of your own, wrap
them in `<mark>` as you write each row, on the input's `input` event.

**Not yet:** groups in a list of your own. Several values are a tag input's (`<vera-tag-input>`), which suggests
nothing yet. No screen reader and no IME has been tried.

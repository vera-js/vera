---
title: Combobox
entry-id: veracombob
entry-type: component
status: published
summary: A text field that suggests words as people type.
package: combobox
---
## Write it

Put an `<input>` and its `<datalist>` inside `<vera-combobox>`. The input's `list` is the datalist's `id`.

```html
<vera-combobox>
  <label>City <input name="city" list="cities"></label>
  <datalist id="cities"><option>Oslo</option><option value="Paris">France</option></datalist>
</vera-combobox>
```

What is sent is the text in the field, and any text is allowed. If people must pick a known option, use a [select](/docs/components/select).

- Down and Up open the list and move in it. Enter takes the marked suggestion, and Escape closes the list.
- Nothing is marked until someone presses an arrow, so Enter sends the form as in any text field.
- Case and accents don't matter: `sao` finds "São Paulo".
- At most 100 suggestions are drawn. A last line says how many there are.

## Know what was chosen

```js
document.querySelector('vera-combobox').addEventListener('comboboxselect', (event) => console.log(event.detail.value));
```

For typed text, listen to the input's own `input` and `change`.

## Allow only the suggestions

`strict` makes the field invalid when its text is not one of them. The text is kept, so people can fix it. Check it on your server too.

```html
<form>
  <vera-combobox strict strict-message="Choose a city we fly to.">
    <label>To <input name="to" list="cities" required></label>
    <datalist id="cities"><option>Oslo</option><option value="Paris">France</option></datalist>
  </vera-combobox>
  <button>Send</button>
</form>
```

## Group the suggestions

Put the options in an `<optgroup>` with a `label`. The label is a heading in the list, and the arrow keys go past it.

```html
<datalist id="stops">
  <optgroup label="Europe"><option>Oslo</option><option>Paris</option></optgroup>
  <optgroup label="Asia"><option>Osaka</option></optgroup>
</datalist>
```

A group with no match isn't shown.

## Complete the word while people type

`complete-inline` adds the rest of the first suggestion that starts with the typed text. After "os" the field holds "oslo" with "lo" selected, so the next letter replaces it.

```html
<vera-combobox complete-inline>
  <label>City <input name="city" list="cities"></label>
  <datalist id="cities"><option>Oslo</option><option value="Paris">France</option></datalist>
</vera-combobox>
```

- Enter, Tab and leaving the field keep the added text. Escape and Backspace drop it.
- The form sends what the field shows, the added text too. Use this only where people mean to write one of the suggestions.
- It works only for letters typed at the end of the text, and never in an `<input type="email">`.

If your page filters the list itself, listen for `input` on `<vera-combobox>`, and search for `input.value.slice(0, input.selectionStart)`. That is the text without what was added.

## Load suggestions from a server

Add `filter="none"`, and write new options into the datalist each time the input sends `input`. While you wait, set `aria-busy="true"` on the datalist. The list then says that it is loading.

## Design your own rows

Write a list in place of the datalist, outside the `<label>`. `data-value` is the text that a row puts in the field.

```html
<vera-combobox>
  <label>Fruit <input name="fruit"></label>
  <ul data-vera-part="list" popover="manual">
    <li data-value="apple"><b>Apple</b>, in season</li>
  </ul>
</vera-combobox>
```

A row can't hold links, buttons or fields, and a list of your own has no groups.

## Add a button that opens the list

Put it after the label, and give it a name. It shows every suggestion, whatever the text is.

```html
<button data-vera-part="trigger" aria-label="Show cities">▾</button>
```

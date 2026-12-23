---
title: Select
entry-id: veraselect
entry-type: component
status: published
summary: A list to choose from, with search, icons and more than one choice when you need them.
package: select
---
## Write it

Write your options inside `<vera-select>`, as you would in a native `<select>`.

```html
<form>
  <vera-select name="flavor">
    <option value="vanilla" selected>Vanilla</option>
    <option value="pistachio">Pistachio</option>
  </vera-select>
</form>
```

- The form sends the chosen option's `value` under `name`.
- Give it a name with `aria-label`, or with a `<label for>` that points at the select's `id`.
- Arrow keys move, a letter jumps to an option, and Escape closes the list.

To know what was chosen, listen for `change` and read the select's `value`. If people may type any text at all, use a [combobox](/docs/components/combobox) instead.

## Ask for a choice

`placeholder` shows while nothing is chosen. `required` stops the form until something is.

```html
<vera-select name="flavor" placeholder="Pick a flavor" required required-message="Pick a flavor first" aria-label="Flavor">
  <option value="vanilla">Vanilla</option>
  <option value="chocolate">Chocolate</option>
</vera-select>
```

To offer "None", write an option with `value=""`. People can choose it, and so can your code with `select.value = ''`. If it is the first option, `required` asks for another one. `select.value = null` always leaves nothing chosen.

## Group options and add icons

An `<option>` holds only text. Use `<vera-option>` for a row with an icon or a description.

```html
<vera-select name="flavor">
  <optgroup label="Classics"><option value="vanilla" selected>Vanilla</option></optgroup>
  <vera-option value="pistachio"><svg slot="icon">…</svg> Pistachio</vera-option>
</vera-select>
```

For a line under the label, put `<span slot="description">` in a `<vera-option>`, or `data-description` on an `<option>`.

## Let people choose several

`multi` shows each choice as a chip with its own remove button. `clearable` adds one button that clears them all.

```html
<vera-select multi clearable aria-label="Toppings">
  <option value="fudge" selected>Fudge</option>
  <option value="nuts">Nuts</option>
</vera-select>
```

With `multi`, `value` is an array.

## Add a search box

`searchable` filters the options as people type. `creatable` also lets them add what they typed as a new option.

```html
<vera-select searchable creatable search-placeholder="Type a flavor" aria-label="Flavor">
  <option value="vanilla">Vanilla</option>
  <option value="chocolate">Chocolate</option>
</vera-select>
```

## Load options from a server

Add `remote`. When the search text changes, the select sends `filter` with the text in `detail.query`. Fetch your results, then set the select's `options` property to an array of `{ value, label }`. Set `loading` while you wait.

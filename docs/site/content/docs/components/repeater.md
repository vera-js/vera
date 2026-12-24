---
title: Repeater
entry-id: vercrepeat
entry-type: component
status: published
summary: Rows of a form that people can add, copy, remove, move and fold.
package: repeater
---
## Write it

Write your rows in a list, and one empty row in a `<template>`.

```html
<form>
  <vera-repeater name="items" min="1" max="5">
    <ol>
      <li><fieldset><legend>Item <span data-vera-part="number">1</span></legend>
        <label for="a">Name</label> <input id="a" name="items[0][name]">
        <button type="button" data-vera-part="remove">Remove</button></fieldset></li>
    </ol>
    <template>
      <li><fieldset><legend>Item <span data-vera-part="number"></span></legend>
        <label for="{id}">Name</label> <input id="{id}" name="items[0][name]">
        <button type="button" data-vera-part="remove">Remove</button></fieldset></li>
    </template>
    <button type="button" data-vera-part="add">Add an item</button>
    <button type="button" data-vera-part="undo" hidden>Undo</button>
  </vera-repeater>
</form>
```

- `name` is how your field names begin. The number in `items[0][name]` is counted again after each change.
- `{id}` becomes a new id in each new row, so its label works.
- Focus goes to a new row. The `<legend>` gives the row a name there.
- The undo button shows after a removal, until the next change.

## Set how many rows there can be

At `min` the remove buttons do nothing, and at `max` the add button does nothing. `min` doesn't add rows: write the first ones yourself. Check the number on your server too.

## Let people copy and move rows

Add these buttons to a row, and to the row in the `<template>`.

```html
<button type="button" data-vera-part="earlier">Earlier</button>
<button type="button" data-vera-part="later">Later</button>
<button type="button" data-vera-part="copy">Copy</button>
```

A copy doesn't take over a chosen file or a hidden field.

## Let people fold a row

Put a button marked `fold` in the row, and mark what it hides `body`. The button stays outside the `body` box.

```html
<li><fieldset><legend>Stop <span data-vera-part="number">1</span></legend>
  <button type="button" data-vera-part="fold" hidden>Details</button>
  <div data-vera-part="body"><label for="city">City</label> <input id="city" name="stops[0][city]" required></div></fieldset></li>
```

- Write the same in the row of the `<template>`. New rows are open.
- `aria-expanded="false"` on the button starts a row folded.
- The form still sends the fields of a folded row. If one of them is wrong when the form is sent, the row opens by itself.

## Know what changed

`repeaterchange` comes after each change, with `kind`, `row` and `index` in `detail`. `kind` is `add`, `copy`, `remove`, `move` or `undo`. Cancel `beforerepeaterchange` to refuse one.

To add a row from your code, call `add()` on the element.

## Reset the form

A reset puts the values back, but not the rows. Added rows stay, and removed ones don't return.

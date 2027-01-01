# @vera-components/repeater

`<vera-repeater>`: rows of a form that the user adds, copies, removes, reorders and folds. The rows, the buttons and the words are yours.

<!-- recipe -->
```js
import '@vera-components/repeater';

document.body.innerHTML = `
  <form>
    <button hidden></button>
    <vera-repeater name="items" min="1" max="5">
      <ol>
        <li><fieldset><legend>Item <span data-vera-part="number">1</span></legend>
          <label for="a">Name</label> <input id="a" name="items[0][name]">
          <button name="do" value="remove:0" formnovalidate data-vera-part="remove">Remove</button></fieldset></li>
      </ol>
      <template>
        <li><fieldset><legend>Item <span data-vera-part="number"></span></legend>
          <label for="{id}">Name</label> <input id="{id}" name="items[0][name]">
          <button name="do" value="remove:0" formnovalidate data-vera-part="remove">Remove</button></fieldset></li>
      </template>
      <button name="do" value="add" formnovalidate data-vera-part="add">Add an item</button>
      <button type="button" data-vera-part="undo" hidden>Undo</button>
    </vera-repeater>
    <button>Send</button>
  </form>`;
```

- **With no script** the buttons submit, with their `name` and `value`, and your server answers with the changed form. Enter in a field
  presses the form's first submit button, so put your own send button, or a hidden one, before the rows. With the script these buttons
  submit nothing. A `value` that ends in an index (`remove:0`) follows its row, in the `<template>` too.
- **The rows** are the children of the first `<ul>` or `<ol>` that is a child of the element, or of your `data-vera-part="rows"`. They are moved
  and never made again, so a chosen file, half-typed text and a component in a row stay.
- **A new row** is the first element of your `<template>`. `{id}` in its attributes becomes an id of its own, once.
- **Names:** with `name="items"`, given as an attribute or a property, the index in `items[0][name]` is counted from the rows' order after
  each change. `items[]` and other names
  are left alone, and `names="keep"` counts nothing. A checked radio stays checked through it.
- **A repeater in a row** counts its own: give it `name="items[0][options]"` and its fields `items[0][options][0][label]`.
- **Several fields in a row need an index.** An unchecked box named `gift[]` sends nothing, and the later rows' values move up. Development warns.
- **`min` and `max`:** the button that would go past is `aria-disabled` and keeps focus. Check on the server too.
- **Focus** goes to the new row, or to its first field with `focus-on="field"`; after a removal to the row before, else the next, else the add
  button. Give each row a `<fieldset>` and `<legend>`, so it has a name there.
- **Copy:** a `copy` button in a row puts a new row from your template after it, with the row's values: each field gets the value of the
  field of its name, the row's index aside. A hidden field (a record's id) stays as the template has it, as a chosen file and a component's
  value do. With `names="keep"` a radio is as the template made it, since its group would be the row's it came from. Focus goes to the new row.
  The fields fire no `input`: `repeaterchange` with `kind: 'copy'` tells of it, and its `from` is the row copied.
- **Folding:** a `<button type="button" data-vera-part="fold" hidden>` in a row shows and hides what you mark `data-vera-part="body"` there, beside the
  button and not around it. `aria-expanded` on the button is the state. A new row and a copy are as your template has them, open; serve a row folded with
  `aria-expanded="false"`. A row keeps its state when it is moved, and when its removal is undone. Folded fields are still sent. With no script the button
  stays hidden and everything is open.
- **A folded row opens by itself** when a field in it is invalid, so a blocked submit can show which (a script's `checkValidity()` opens it too), and when
  find-in-page finds its text, where the browser has `hidden="until-found"`. There the box itself stays: put a padding or a border on something inside it.
- **Undo** puts the last removed row back where it was, with what was typed in it, until the next change of the rows or a form
  reset. There is no "are you sure?".
- **Order:** the `earlier` and `later` buttons. For dragging, put `<vera-sortable-list>` around the list inside the element, and mark the list
  `data-vera-part="rows"`. The names are counted again after its moves too.
- **Events:** `beforerepeaterchange`, cancelable, then `repeaterchange`. Both bubble, with `{ kind, row, index }`, `kind` being `add`, `copy`
  (with `from`, the row copied), `remove`, `move` or `undo`. A row dragged by `<vera-sortable-list>` is told by that element's events. A framework that renders the rows cancels
  the first, changes its own data, and takes `names="keep"`: it writes the names itself.
- **Said to a screen reader:** a removal, a move and an undo, once. `removed-message`, `moved-message` and `undone-message` are your own words, with
  `{number}` and `{count}`.
- **A form reset** puts values back and leaves the rows as they are.
- **`add()`** adds a row from a script and leaves focus alone.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. The only look is the focus ring of a row. `data-vera-look="none"` drops it.
- **With no look of ours.** `import '@vera-components/repeater/structure'` in place of `@vera-components/repeater` registers the same element with the rows, their names and numbers, the words and the events, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/repeater/repeater.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** nothing it needs: our look is the focus ring of a row alone, and without it the browser draws its own.
- **Not in this version:** one button that folds every row. Not tried by hand yet: a screen reader on add, remove and the new number.

## As one file you can edit

`@vera-components/repeater/kit` is `<vera-repeater>` as one readable file, `kit/vera-repeater.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/repeater/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/repeater/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-repeater>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/repeater/behavior` and `@vera-components/repeater/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/repeater` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.

# @vera-components/transfer-list

`<vera-transfer-list>`: a choice whose order matters (the columns of a table, the steps of a job), over your own list of checkboxes
and your own second list. Tested in Chromium, Firefox and WebKit. **Not tested:** touch and screen readers.

<!-- recipe -->
```js
import '@vera-components/transfer-list';

document.body.innerHTML = `
  <form>
    <vera-transfer-list>
      <ul aria-label="Columns">
        <li><label><input type="checkbox" name="cols" value="name" checked data-place="2"> Name</label></li>
        <li><label><input type="checkbox" name="cols" value="size" checked data-place="1"> Size</label></li>
        <li><label><input type="checkbox" name="cols" value="date"> Date</label></li>
      </ul>
      <ol data-vera-part="chosen" aria-label="Chosen columns"></ol>
    </vera-transfer-list>
  </form>`;
```

**Does the order matter?** If not, use `<vera-listbox>` alone: one list is easier than two. There are no Add and Remove buttons
between the lists either: ticking a row is choosing it.

**Ticking makes an entry** at the end of the list marked `data-vera-part="chosen"`, and unticking takes it away. Nothing of yours
moves. Put the first list in a `<vera-listbox>` for one Tab stop and typing to jump, and the second in a `<vera-sortable-list>`, as
its direct child, so its entries can be dragged and moved by keys. This element imports neither: import them yourself. Without
the second the order is the one things were ticked in, and the default entry has no handle (it has one where the list is inside a custom element).

**What the form has** is your checkboxes, as always: they keep their names, and with no script they submit in the order of the page. With it
their values come in the order of the entries, `cols=size&cols=name`, put in as the form's data is made (the `formdata` event), so a submit and
`new FormData(form).getAll('cols')` both have it. Every other field keeps its place, but for one outside the element, before it, with the same name and the same value as one of yours: the two cannot be told apart. `form.elements` is in the order of the page.

**The order it starts in** is the page's, or your `data-place="1"` on each checkbox; those with none come after. From the user's first
choice or move the order is theirs, and a new row comes at the end. A form reset goes back to the served one.

**Events** are the platform's, and the sortable list's. Cancel a checkbox's `click` to refuse a choice; `change` follows one. The order
moving is `sortablechange`. A `checked` that a script writes raises nothing: the form has it at once, its entry comes when focus next enters, at any change to the rows, or as the form's data is made.

**An entry of your own** is the `<li>` in a `<template data-vera-part="entry">`. `data-vera-part="label"` is given the row's name, `{item}` in an
`aria-label` is too, and a `<button data-vera-part="remove">` unticks the row. Step buttons (`earlier`, `later`) go there too, and are worth
having: they need no explaining.

```html
<template data-vera-part="entry">
  <li>
    <button type="button" data-vera-part="handle" aria-label="Move {item}"></button>
    <span data-vera-part="label"></span>
    <button type="button" data-vera-part="earlier" aria-label="Move {item} up">↑</button>
    <button type="button" data-vera-part="later" aria-label="Move {item} down">↓</button>
    <button type="button" data-vera-part="remove" aria-label="Remove {item}">×</button>
  </li>
</template>
```

A row's name is its `data-vera-label`, else its checkbox's label without what is marked `data-vera-part="description"`. A name that changes is followed. A disabled checkbox that is
ticked keeps its entry, submits nothing, and its remove button is disabled.

**Words.** `move-text`, `remove-text`, `added-message` and `removed-message`, English by default, with `{item}` and, in the messages, `{count}` in the page's numerals (`added-message-one`, `-few` and the rest for a language's plural forms). An empty message
says nothing. A note marked `data-vera-part="empty"` is hidden while something is chosen.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops it. The two lists stand side by side where both have 14em, else one
above the other. A checkbox outside any `<li>` (a "select all" of yours) is left alone.

**With no look of ours.** `import '@vera-components/transfer-list/structure'` in place of `@vera-components/transfer-list` registers the same element with the two lists kept alike, the words, the search and the value of the form, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/transfer-list/transfer-list.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the two lists side by side. The remove button's size, at least 24 × 24 CSS px, and how it shows while it is `:disabled`. A box that cannot be ticked, `[aria-disabled="true"]`: it is not `disabled`, so the browser shows it as any other.

**Search and all at once.** An `<input type="search" data-vera-part="search">` in the element hides the rows whose name does not hold each word
typed, in any order ("smith john" finds "John Smith"), case and accents aside in the field's language, and says how many show (`found-message`); the listbox passes hidden rows over, and Enter in it sends nothing. A
row you hid stays hidden. `<button type="button" data-vera-part="choose-all" hidden>` ticks every row that shows and is not disabled, and
`data-vera-part="remove-all"` unticks every one chosen: write them `hidden`, since with no script they do nothing, and the script shows them.
Each is `aria-disabled` where there is nothing to do. `remove-all` takes hidden ones too. Every row is ticked by its own click, so a `click` you cancel refuses that one and
`change` follows the others, and it is one pass and one message (`all-added-message`, `all-removed-message`).

**A search of the chosen** is a second field, `<input type="search" data-vera-part="search-chosen">`, by the same matching. The entries it hides keep their
place in the order and are still submitted. In a `<vera-sortable-list>` an entry moves past the next one that shows: it lands right beside that one, and
the hidden ones keep their order among themselves. A row ticked meanwhile whose name does not match is chosen and hidden. A form reset that empties a search shows all again.

**A limit:** `max="3"`. At three the other checkboxes are `aria-disabled`: they can still be reached, and a press on one is canceled, so no `change` comes, and
says why (`limit-message`, whose `{count}` is `max`). It is said too when the third is ticked. A note marked `data-vera-part="limit"`, written `hidden`, shows
while no more can be chosen. `choose-all` ticks from the top until the limit. The page's own `disabled` is never touched. What is served or set by a script past the limit
stays chosen and is submitted, and nothing more can be ticked until enough are removed. With no script there is no limit, so check on the server too.

**Not yet:** several hundred rows ticked one by one, which is one pass for each.

## As one file you can edit

`@vera-components/transfer-list/kit` is `<vera-transfer-list>` as one readable file, `kit/vera-transfer-list.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/transfer-list/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/transfer-list/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-transfer-list>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/transfer-list/behavior` and `@vera-components/transfer-list/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/transfer-list` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.

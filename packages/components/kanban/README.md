# @vera-components/kanban

`<vera-kanban>`: columns of cards, put in order and moved from one column to another by their user, over your own headings and lists.

<!-- recipe -->
```js
import '@vera-components/kanban';

document.body.innerHTML = `
  <vera-kanban>
    <section aria-labelledby="todo"><h3 id="todo">To do</h3>
      <ul data-column="todo">
        <li><button type="button" data-vera-part="handle" aria-label="Move Fix login"></button> <a href="/7">Fix login</a></li>
      </ul>
    </section>
    <section aria-labelledby="doing"><h3 id="doing">Doing</h3>
      <ul data-column="doing"><li data-vera-part="empty">No cards yet</li></ul>
    </section>
  </vera-kanban>`;
document.querySelector('vera-kanban').addEventListener('kanbanchange', ({ detail }) => {
  console.log(detail.item, detail.to.list.dataset.column, detail.to.index);
});
```

The board is yours and stays yours: no node is added to it. A column is a `<ul>` or `<ol>` with `data-column`, named by its own label or
by that of the section around it. With no script it is lists under headings, which is also what a screen reader meets.

**The handle** is your own `<button data-vera-part="handle">`, one in each card that can move, named for its card. An empty one is
drawn as a grip.

| With | How |
| --- | --- |
| A mouse, a pen, a finger | Drag the handle. The board scrolls sideways near its edge, and what scrolls the columns, up and down. Escape puts the card back. |
| Single presses, no drag | Press the handle, then the card whose place it should take, or the column itself for its end. The easier way on a phone. |
| The keys | Space or Enter on the handle picks the card up; Up, Down, Home and End move it in its column; Left and Right take it to the next column, at the same place or the last; Space or Enter drops it; Escape puts it back. |

Focus stays on the handle. Focus that leaves the board puts a held card back.

**On a column's list**

- `data-limit="3"`: a whole number of cards; over it the list has `data-vera-over` and the move that did it says so. Any other value is no limit, and a development warning says so. Nothing is refused: cancel
  `beforekanbanchange` for that. The count in the heading is your text.
- `data-closed`: takes no card from another column. The keys pass over it, a drop there puts the card back and says why.
  Its own cards still move.
- `<li data-vera-part="empty">`: your words for a column with no card, shown only then. It is no card and no place.

**Events**, on the element, bubbling, one pair for each move and never while a card is held: `beforekanbanchange`, cancelable, before
the DOM changes, and `kanbanchange` after. Both carry `{ item, from, to, reason }`, where `from` and `to` are `{ list, index }`, the index
among the column's cards from 0, and `reason` is `'pointer'` or `'keyboard'`.

**A framework that renders the board** must move its data, not have its nodes moved under it. Cancel the first event, move the card in
your data, and render with keys. `kanbanchange` is not fired then; the card's new place is said at the first change to either list,
and with no change in one second "put back" is. Where your framework makes the card anew in the other column, give each card an `id`: the
new one is found by it, and focus goes to its handle.

**Saving, and with no script.** The board has no form value. Hidden fields in the cards submit in document order. For a page with no
script, put a small form in each card with a `<select>` of the columns and a button, which is also the way for those who do not drag.

**Words.** `lifted-message`, `moved-message`, `dropped-message` and `canceled-message` with `{item}`, `{column}`, `{position}` and `{count}`;
`refused-message` with the first two; `over-message` with `{column}` and `{limit}`. English by default; an empty one says nothing. A card's
name is its `data-vera-label`, else its text without its controls', else its handle's name.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops it. What a drag needs stays: the handle's touch rules,
no scroll snapping while a card is held, and a least height for a column, since one with no height cannot be dropped on.

**With no look of ours.** `import '@vera-components/kanban/structure'` in place of `@vera-components/kanban` registers the same element with the moves by hand and by keys, the limits and closed columns, the words and the events, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/kanban/kanban.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the columns side by side, with `overflow-x: auto` if they are to scroll, and `list-style: none`, or a `<ul>` shows its bullets. The handle's sign, where yours is empty, its size, at least 24 × 24 CSS px, `cursor: grab`, and how it shows while it is `:disabled`. The held card, `[data-vera-lifted]`: under forced colors by an outline and not by a shadow. A column over its limit, `[data-vera-over]`, by more than a color, and one that takes no card while one is held, `[data-vera-sorting] [data-closed]`. The cards beside the held one step aside at once: `[data-vera-sorting] li:not([data-vera-lifted]) { transition: translate 160ms }` moves them, under `prefers-reduced-motion: no-preference`.

**Columns that scroll.** The board may scroll sideways, and the page down. A column with its own `overflow` clips a card that is
held over another column: it moves and drops all the same, but is not seen on its way. The board is clipped 3em under its highest column too, for the look's
sideways scrolling: give the board more `padding-block-end` where the cards are higher than that.

**Columns in groups.** The look gives each direct child of the board the width of one column, so two columns in a group with a heading of its own lie over the next group. Give the
groups `flex: none` and the columns in them a width, `inline-size: 17em` for one.

**Not yet:** a held card above a column that scrolls, swimlanes, several cards at once, a board of thousands of cards. To move the columns themselves, put the board's own
columns in order from your data. No screen reader and no real finger has been tried.

`@vera-components/kanban/element` exports `defineAs(tag)`, to register the element under a tag of your own, with no side
effect at import.

## As one file you can edit

`@vera-components/kanban/kit` is `<vera-kanban>` as one readable file, `kit/vera-kanban.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/kanban/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/kanban/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-kanban>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/hooks/sortable`, `@verajs/styles`, `@vera-components/kanban/behavior` and `@vera-components/kanban/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/kanban` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.

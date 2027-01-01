# @vera-components/sortable-list

A list the user puts in order, by a mark on your own `<ul>` or `<ol>`. Drag by a handle, tap the handle and then the place, or use the keys. The tag, `<vera-sortable-list>`, does the same around the
list.

<!-- recipe -->
```js
import '@vera-components/sortable-list/plain';

document.body.innerHTML = `
  <form>
    <ul data-vera-sortable-list role="list">
      <li><button type="button" data-vera-part="handle" aria-label="Move Milk"></button> Milk <input type="hidden" name="order" value="milk"></li>
      <li><button type="button" data-vera-part="handle" aria-label="Move Bread"></button> Bread <input type="hidden" name="order" value="bread"></li>
    </ul>
  </form>`;
document.querySelector('ul').addEventListener('sortablechange', (event) => console.log(event.detail.from, event.detail.to));
```

## On your own list

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/sortable-list/dist/vera-sortable-list.css" />`, or import `@vera-components/sortable-list/sortable-list.css` with a
bundler. The import adds the rest, with no core, a frame after the list is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), it is served only as the focus or a press comes to it, and a screen reader finds a plain list until then: call `adopt(document)`, from the same import, after you add one.
Write `role="list"` on a `<ul>` yourself, as above: Safari drops the role of a list whose bullets a sheet takes away. Where there is none the import writes it.

| `<vera-sortable-list>` | On your own `<ul>` or `<ol>` |
| --- | --- |
| around it | `data-vera-sortable-list` on it |
| `lifted-message`, `moved-message`, `dropped-message`, `canceled-message` | the same words with `data-vera-` before them: `data-vera-lifted-message` |
| the events, on the element | the same, on the list |
| `data-vera-look="none"`, `data-vera-sorting` on the element | the same, on the list |
| the handles while there is no script | hidden by `sortable-list.css` where the browser has scripts off |
| works in any shadow root | link `sortable-list.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows holds for both, and names the tag's attributes.

The list is yours and stays yours: nothing is added to it. The order of the items in the DOM is the only state, so the
fields inside them submit in that order, and there is no value to keep in step. A form reset does not restore the order.

**The handle** is your own `<button data-vera-part="handle">`, one in each item that can move, named for its item. An
empty one is drawn as a grip. None is made for you: its name is yours to write, and a framework that renders the list would
meet a node it did not make. An item with no handle, or a disabled one, stays put until others pass it.

**Moving an item**

| With | How |
| --- | --- |
| A mouse, a pen, a finger | Drag the handle. The list, or the page, scrolls near its edge. Escape puts the item back. |
| Single presses, no drag | Press the handle, then press the row whose place it should take (or the handle again). |
| The keys | Space or Enter on the handle picks it up; Up, Down, Home and End move it; Space or Enter drops it; Escape puts it back. |
| Step buttons | `<button data-vera-part="earlier">` and `"later"` in an item move it one place. |

While an item is held, a press on a row is its place, not its link's. Focus leaving the list puts the item back.

**Add the step buttons where you can.** They need no explaining, and a screen reader that keeps the arrow keys for reading (NVDA and
JAWS, in browse mode) presses them as any button.

**With no script** a handle does nothing, and `sortable-list.css` hides it where scripts are off. Around the list by the tag, hide it until the element is there too:
`vera-sortable-list:not(:defined) [data-vera-part="handle"] { visibility: hidden }`. Step buttons can work: make them
submit buttons, `<button name="earlier" value="milk" data-vera-part="earlier">`, and let the server move the item. With the script the
same press moves it here and submits nothing. A number field for each item's place is the other plain way.

**Events**, on the element, bubbling, one pair for each move and never while an item is held. `beforesortablechange` comes before the
DOM changes and can be canceled; `sortablechange` after. Both carry `{ item, from, to, reason }`: the indexes
count every `<li>` from 0, but one marked `data-vera-part="empty"`, and `reason` is `'pointer'` or `'keyboard'` (a screen reader's press is the second). A list inside an item
fires its own, which bubble here too: look at `event.target`.

**A framework that renders the list** must move its data, not have its nodes moved under it. Cancel the first event:

```js
list.addEventListener('beforesortablechange', (event) => {
  event.preventDefault();
  const { from, to } = event.detail;
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  render(next); // keyed, so the item's own nodes move
});
```

`sortablechange` is not fired then. At the first change to the list, focus is given back to the button if your render lost it, and
the item's place is said. With no change in one second it was refused, and "put back" is said. A slower render is yours to announce.
A change to the list's items while one is held lets
it go.

**Words.** `lifted-message`, `moved-message`, `dropped-message` and `canceled-message`, English by default, with `{item}`,
`{position}` and `{count}`; an empty one says nothing. An item's name is its `data-vera-label`, else its text without its controls',
else its handle's name.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops it. A `<ul>` loses its bullets and gets
`role="list"`, which Safari would otherwise drop; an `<ol>` keeps its numbers. While an item is held the host has
`data-vera-sorting` and the item `data-vera-lifted`. Rows move by the `translate` property, so your own `transform` stays, and a `translate` from your stylesheet is replaced while an item is held;
with reduced motion they move at once. One rule is `!important`: `touch-action: none` on a handle, since a page's own
`button { touch-action: manipulation }` would make a finger scroll instead.

**With no look of ours.** `import '@vera-components/sortable-list/structure'` in place of `@vera-components/sortable-list` registers the same element with the moves by hand and by keys, the words and the events, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/sortable-list/sortable-list.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the handle's sign, where yours is empty, and its size, at least 24 × 24 CSS px, with `cursor: grab`, since else nothing says that it can be dragged, and how it shows while it is `:disabled`. `list-style: none`, or a `<ul>` shows its bullets. The held item: `[data-vera-lifted]`, under forced colors by an outline and not by a shadow. The items beside it step aside at once: `[data-vera-sorting] li:not([data-vera-lifted]) { transition: translate 160ms }` moves them, under `prefers-reduced-motion: no-preference`.

**Not yet:** a row of items or a grid (one column only), moves between two lists, several items at once, a scaled or rotated list.
No screen reader and no real finger has been tried.

`@vera-components/sortable-list/element` exports `defineAs(tag)`, to register the element under a tag of your own, with no side
effect at import.

## The tag, `<vera-sortable-list>`

```js
import '@vera-components/sortable-list';

document.body.innerHTML = `
  <form>
    <vera-sortable-list>
      <ul>
        <li><button type="button" data-vera-part="handle" aria-label="Move Milk"></button> Milk <input type="hidden" name="order" value="milk"></li>
        <li><button type="button" data-vera-part="handle" aria-label="Move Bread"></button> Bread <input type="hidden" name="order" value="bread"></li>
      </ul>
    </vera-sortable-list>
  </form>`;
document.querySelector('vera-sortable-list').addEventListener('sortablechange', (event) => console.log(event.detail.from, event.detail.to));
```

## As one file you can edit

`@vera-components/sortable-list/kit` is `<vera-sortable-list>` as one readable file, `kit/vera-sortable-list.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/sortable-list/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/sortable-list/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-sortable-list>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/hooks/sortable`, `@verajs/styles`, `@vera-components/sortable-list/behavior` and `@vera-components/sortable-list/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/sortable-list` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.

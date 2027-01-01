# @vera-components/virtual-list

A list of thousands of rows that has only those near what is seen in the page, by a mark on your own scroller. Your page renders them, with
whatever it renders with, and is told which. The tag, `<vera-virtual-list>`, does the same. Tested in Chromium, Firefox and WebKit. **Not tested:** touch scrolling and
screen readers.

<!-- recipe -->
```js
import '@vera-components/virtual-list/plain';

document.body.innerHTML = `
  <div data-vera-virtual-list data-vera-count="10000" data-vera-estimate="32" aria-label="Files" style="block-size: 20rem">
    <ul></ul>
  </div>`;
const files = document.querySelector('[data-vera-virtual-list]');
files.addEventListener('virtualrange', ({ detail: { start, end, keep } }) => {
  const indexes = Array.from({ length: end - start }, (_, i) => start + i);
  if (keep >= 0) indexes[keep < start ? 'unshift' : 'push'](keep);
  files.firstElementChild.innerHTML = indexes.map((i) => `<li data-vera-index="${i}">File ${i + 1}</li>`).join('');
});
```

## On your own scroller

The rules it works by are a file: `<link rel="stylesheet" href="/node_modules/@vera-components/virtual-list/dist/vera-virtual-list.css" />`, or import
`@vera-components/virtual-list/virtual-list.css` with a bundler. **Link it:** there is no list without them. The import adds the rest, with no core, a frame after the element is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), it is served only as the focus or a press comes to it, and a screen reader finds only the rows the page wrote until then: call `adopt(document)`, from the same import, after you add one.

| `<vera-virtual-list>` | On your own element |
| --- | --- |
| the tag | `data-vera-virtual-list` |
| `count`, `estimate`, `overscan`, `orientation`, `columns` | `data-vera-count`, `data-vera-estimate`, `data-vera-overscan`, `data-vera-orientation`, `data-vera-columns`. Each is followed as you change it |
| `data-index` on a row | `data-vera-index` |
| `list.scrollToIndex(index, { block })` | `scrollToIndex(list, index, { block })`, from the same import |
| `list.splice(at, removed, added)` | `splice(list, at, removed, added)` |
| `list.range` | `rangeOf(list)` |
| `virtualrange`, on the element | the same |
| works in any shadow root | link `virtual-list.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

**Do you need it?** A few hundred plain rows are fine without. `content-visibility: auto` on the rows of a list of a few thousand costs you
nothing but a rule, and leaves searching the page, printing and selecting as they are. This is for lists beyond that.

**The contract** is three things. Give the element a height (`block-size`, `max-block-size`, or a place in a layout that has one): it
is the scroller. Put one empty `<ul>` or `<ol>` directly in it. On `virtualrange` (it does not bubble: listen on the element), render an `<li data-index>` for each row from
`start` up to `end`, in order, and one more for `keep` where that is not -1: the row with focus, which would lose it if it went.
Render by key (the row's own id), so a row that stays is the same element. The example above makes every row anew, which is fine for text alone.

**Rows may have any height.** `estimate` is what a row is taken for until it has been seen, and each is measured after that, again
whenever it changes. The nearer the estimate, the truer the scroll bar. What is seen does not move when a row above it turns out higher.

**Rows that come and go.** More at the end, or fewer: set `count`. Anywhere else, call `splice(at, removed, added)` as you
change your data and before you render, and it writes `count` for you: the sizes of the other rows stay theirs, and what is seen stays in view. At the very top, new first rows are shown.

```js
messages.unshift(...older);
list.splice(0, 0, older.length);
```

**`scrollToIndex(index, { block })`** brings a row to the view's `'start'`, `'center'` or `'end'`, at once, and puts it right over the next
frames as the rows around it are measured. `range` is the last `virtualrange`'s detail, for a page that comes to the element late.

**In React** set your state in the handler inside `flushSync`, so a fast scroll is rendered before it is painted. Without it the rows
come a frame later, which `overscan` mostly covers.

**For a screen reader** each row is given `aria-setsize` and `aria-posinset`, so it is "12 of 10,000". Where no row holds anything Tab stops on, the
element takes focus itself (`tabindex="0"`), so the keyboard can scroll it: name it with `aria-label`.
End goes to the last row at once, with no smooth scrolling: the engine's would stop at the end as it was before the rows it passes were measured.
The engines' scroll anchoring is off in the list, so its rows are no anchor for the page around it either.

**What a page with only some rows cannot do**, here as in every such list: the browser's own search finds only the rows that are there, and so do
printing and Ctrl+A. Give the page a search of its own, and print from another view. Tab goes from one row to the next as far as the
rows that are rendered; as focus moves, more come. Put a way past the list before it.

**How long?** Engines have a highest box: Firefox 159 held 17,000,000 px and gave 20,000,000 no height at all; Chromium 159 and WebKit 27 stop at 33,554,428. That is
about 400,000 rows of 40 px. Development says so where a list is higher. Show pages, or let a search narrow them.

**Across:** `orientation="horizontal"` lays the rows in a line that scrolls sideways, right to left too, a strip of cards or a
timeline. Give the element a width; a row's `estimate` and its measured size are its width. End, and Cmd with the arrow that goes
forward, go to the last. Its direction is read when it is served: a page that turns `dir` later sets `orientation` again with it.

**A grid:** `columns="4"` lays the rows in lines of four down the page, each a share of the width, with the list's own `gap` between
them. `virtualrange` asks for whole lines: `start` is a multiple of four. A line is as high as its first item's top to the next
line's: give the items of a line one height. `splice` keeps no sizes in a grid, only their number. A grid that scrolls sideways,
and a number of columns that follows the width, are not here yet.

**Not here:** sticky headers, and the window as the scroller.

| Attribute | |
| --- | --- |
| `count` | How many rows there are. |
| `estimate` | A row's height in pixels until it is measured. Default 40. |
| `overscan` | Rows more at each side of what is seen; half as many behind a scroll. Default 4. |
| `orientation` | `horizontal`: the rows go across, and the element scrolls sideways. |
| `columns` | A grid down the page: how many to a line. Default 1. |

The arithmetic is `@verajs/hooks/virtual-range`, for a table or a tree of your own. There is no look: the rows are yours.
`./element` has `defineAs(tag)` and registers nothing at import.

## The tag, `<vera-virtual-list>`

```js
import '@vera-components/virtual-list';

document.body.innerHTML = `
  <vera-virtual-list count="10000" estimate="32" aria-label="Files" style="block-size: 20rem">
    <ul></ul>
  </vera-virtual-list>`;
const files = document.querySelector('vera-virtual-list');
files.addEventListener('virtualrange', ({ detail: { start, end, keep } }) => {
  const indexes = Array.from({ length: end - start }, (_, i) => start + i);
  if (keep >= 0) indexes[keep < start ? 'unshift' : 'push'](keep);
  files.firstElementChild.innerHTML = indexes.map((i) => `<li data-index="${i}">File ${i + 1}</li>`).join('');
});
```

## As one file you can edit

`@vera-components/virtual-list/kit` is `<vera-virtual-list>` as one readable file, `kit/vera-virtual-list.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/virtual-list/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/virtual-list/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-virtual-list>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/virtual-range`, `@verajs/styles`, `@vera-components/virtual-list/behavior` and `@vera-components/virtual-list/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/virtual-list` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.

---
title: Virtual list
entry-id: vercvirtua
entry-type: component
status: published
summary: A list of many thousands of rows that draws only the ones in view.
package: virtual-list
---
## Write it

Give `<vera-virtual-list>` a height and the number of rows, and put one empty list inside it.

```html
<vera-virtual-list count="10000" estimate="32" aria-label="Files" style="block-size: 20rem">
  <ul></ul>
</vera-virtual-list>
```

The element doesn't make the rows. It sends `virtualrange`, and your code draws the rows it asks for.

```js
const files = document.querySelector('vera-virtual-list');
files.addEventListener('virtualrange', ({ detail: { start, end, keep } }) => {
  const indexes = Array.from({ length: end - start }, (_, i) => start + i);
  if (keep >= 0) indexes[keep < start ? 'unshift' : 'push'](keep);
  files.firstElementChild.innerHTML = indexes.map((i) => `<li data-index="${i}">File ${i + 1}</li>`).join('');
});
```

- Each row needs its number in `data-index`, counted from 0.
- `end` is one past the last row.
- `keep` is a row that has focus but is out of view. Draw it too, or focus is lost. It is -1 when there is none.
- The event doesn't bubble, so listen on the element itself.

Name the list with `aria-label`. If Tab stops at nothing in the rows, the list itself takes focus, so that the keys can scroll it.

`estimate` is a row's height in pixels until it is measured. Rows can have any height.

## Add and remove rows

For rows at the end, set `count`. Anywhere else, call `splice` after you change your data. It sets `count` for you, and what people see stays in place.

```js
messages.unshift(...older);
list.splice(0, 0, older.length);
```

## Go to a row

Call `scrollToIndex(index, { block: 'center' })`. `block` is `start`, `center` or `end`.

## Lay it out another way

`orientation="horizontal"` makes a row that scrolls sideways. `columns="4"` makes a grid.

## Know what people lose

- The browser's own search, printing and Ctrl+A find only the rows that are drawn. Give the page a search of its own.
- About 400,000 rows of 40 pixels is the most that every browser can hold.

A few hundred rows don't need this. Use a plain list.

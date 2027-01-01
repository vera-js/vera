# @vera-components/data-grid

Your own `<table>`, by a mark on it: its cells gone through by the arrow keys and edited in place. The tag, `<vera-data-grid>`, does the same around the table.

<!-- recipe -->
```js
import '@vera-components/data-grid/plain';

document.body.innerHTML = `
  <table data-vera-data-grid>
    <caption>Orders</caption>
    <thead><tr><th data-vera-key="name">Customer</th><th data-vera-key="total" data-vera-editable="number">Total</th></tr></thead>
    <tbody>
      <tr data-vera-key="1"><th scope="row">Ada</th><td data-vera-value="1204.5">$1,204.50</td></tr>
      <tr data-vera-key="2"><th scope="row">Grace</th><td data-vera-value="99">$99.00</td></tr>
    </tbody>
  </table>`;

document.querySelector('table').addEventListener('celledit', ({ detail }) => {
  detail.cell.setAttribute('data-vera-value', detail.value);
  detail.cell.textContent = `$${detail.value}`;
});
```

## On your own table

The look of the open field and of the focus is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/data-grid/dist/vera-data-grid.css" />`, or import
`@vera-components/data-grid/data-grid.css` with a bundler. **Link it:** without it the field is not laid over its cell. The import adds the rest, with no core, a frame after the table is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), the table is served only as the focus or a press comes to it, and a screen reader finds a plain table until then: call `adopt(document)`, from the same import, after you add one.

| `<vera-data-grid>` | On your own `<table>` |
| --- | --- |
| around it | `data-vera-data-grid` on it, or on an element of yours around it |
| `@vera-components/data-grid/filter` | `@vera-components/data-grid/plain-filter`, in place of `/plain` |
| a search field or a "nothing found" beside the table | the mark on your element around them, such as a `<section>`. On the table itself, what is in it is found: a search in a header, a row |
| `count-label`, `empty-label` | `data-vera-count-label`, `data-vera-empty-label`, where the mark is |
| `data-key`, `data-editable`, `data-value` on a row, a header and a cell | `data-vera-key`, `data-vera-editable`, `data-vera-value` |
| the events, on the element | the same, where the mark is |
| the open field, last in the element | with the mark on the table, right after it, or after its `data-vera-table-scroll`. Its own `input` and `change` reach what is around the table, not the table |
| works in any shadow root | link `data-grid.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

**When to use it:** where cells are gone through and edited. For records that are read, use `@vera-components/table` alone: in a grid a
screen reader gives the arrow keys to the page, and its own ways of reading a table stop. The look, sorting and row selection are that
package's; write its attributes on the same table.

**Not tested:** any screen reader, Safari itself, a phone.

## Keys

| Key | What it does |
| --- | --- |
| Arrows | the next cell; nothing wraps, and Left and Right swap right to left |
| Home, End | the row's first and last cell; with Ctrl or Command the table's |
| Page Up, Page Down | as many rows as fit, less one, within the body |
| Enter, F2 | edit the cell; or go in to its controls |
| a letter, Backspace | edit the cell, with that letter or emptied |
| Delete | empty the cell |
| Tab | leave the grid: it is one stop |

A cell with one control gives it the focus. A text field or a `<select>` keeps the arrows; Escape goes back to the cell. In a cell with
several controls Enter goes in, Tab goes round them, and **Escape is the way out**. Controls get `tabindex="-1"` while the grid has them,
and yours back after. A Vera element inside a cell may have a stop of its own.

## Column widths

`@vera-components/table/resize` works in a grid as in a table: import it, mark the table `data-vera-table`, and write its handle in a header.

```html
<th data-key="name">Customer
  <span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Column width"></span></th>
```

The header cell has the focus and the arrows go on through the cells. **Enter or F2 goes in to the handle**; there Left, Right, Home, End and Enter
are the handle's, as that package's README has them, and **Escape goes back to the header**. In a header with a sort button too, Enter goes
to the button and Tab on to the handle. The handle is no tab stop of its own. This is how the ARIA Authoring Practices have a grid cell whose control needs
the arrows. A drag or a double click on the handle opens no cell and sorts nothing; an open cell is kept first, as by any press elsewhere.

## Moving columns

With `@vera-components/table/move` imported, a header marked `data-vera-movable` is dragged to another place, or stepped there by **Shift and Left or Right** with the focus
on it. It is said where the column went. An open edit, the focus, the sort and the checked rows go with their cells. That package's
README has the rest: what stays in place, the events, and what a framework does.

## Editing

`data-editable` on a column's `<th>` makes its body cells editable; its value is the input's type (`number`, `date`; empty is text). For a
`<select>`, or an input with `min` or `required`, write the field in the header: `<template data-vera-part="editor"><select>…</select></template>`.
`data-editable="false"` on a cell leaves that one out. What is edited is the cell's `data-value`, else its text.

A letter typed on an editable cell opens it with that letter as its text, as a spreadsheet does; Backspace opens it emptied, and Delete
empties it and keeps that (a `required` field stays open). `beforecelledit` hears each, with what will be in the field as `value`, so your
code can refuse it. A date, a `<select>` or another field that takes no letter opens with the cell's value. With an input method the first
key is the method's, so there Enter or F2 opens the cell; Space is left to row selection.

**Nothing is written into your table.** The field lies over the cell, and `celledit` says what was typed; your code changes its data and renders.

| In the open cell | |
| --- | --- |
| Enter, Shift+Enter | keep it, and go one row down or up |
| Tab, Shift+Tab | keep it and edit the next or previous editable cell; past the last one, leave |
| Escape | give it back |
| focus goes elsewhere | keep it |

**A value that is not valid is not kept**: the cell stays open with the browser's message, which is also announced, and Enter and Tab stay
in it. **Escape is the way out.** If focus goes to another cell meanwhile, the first is given back and `celleditcancel` says what was typed.

**When your code renders the row away**, the grid looks for its `data-key` again: the edit and the focus go on there. Gone for good, focus
goes to the same column of the row that took its place, and `celleditcancel` has what was typed. A row your filter hides is treated the same, and a
hidden column's cells are passed over: **by the `hidden` attribute.** What only a class hides is not heard, and the arrows still go there.

## Filtering

An entry of its own, imported in place of the plain one, which carries none of it. The field is yours, and what shows when nothing is found:

```html
<script type="module">import '@vera-components/data-grid/filter';</script>
<vera-data-grid>
  <label>Search <input type="search" data-vera-part="search"></label>
  <table>
    <caption>People</caption>
    <thead><tr><th>Name</th><th>City <input type="search" data-vera-part="search" aria-label="Search cities"></th></tr></thead>
    <tbody>
      <tr data-key="1"><td>Zoé</td><td>Lyon</td></tr>
      <tr data-vera-part="empty" hidden><td colspan="2">Nobody by that name</td></tr>
    </tbody>
  </table>
</vera-data-grid>
```

A row stays when it holds each typed word, in any order, in the text of its cells: "lyon zoe" finds Zoé. Capitals and accents do not count, by the
rules of the field's `lang`. **A search inside a header is of that column alone**, and several fields narrow together. In a header with nothing else to press the field takes the
focus of its cell, as any lone field does.

- **Rows get `hidden`.** One you hid yourself stays so, and is not counted. A row's detail rows go and come with it, a closed one still closed, and are not
  searched. A heading (`<th scope="rowgroup">` in a body's first row) goes when none of its rows is left. A hidden column is not searched.
- **The tab stop** of a row that goes is the next row's that shows; an open edit is kept as you go to the field. A checked row that goes
  stays checked, and your form still sends it; "select all" is of the rows that show.
- **Rows that come while something is typed are searched too.** A cell whose text changed is not looked at until the next letter, so a row does not go
  as you edit it. A value a script writes needs an `input` event on the field; a form's reset is followed.
- **Enter in the field sends no form.** The rows are narrowed by then, and a browser would send a form around the grid.
- **Nothing found**: your element marked `data-vera-part="empty"`, served `hidden`, is shown: a row of one cell across all, or anything beside the table.
- **What is said**, a second after the last letter: `count-label` on the element ("{count} rows found"; `count-label-one` and the rest where a language counts in
  forms) or `empty-label` ("No rows found"). Empty says nothing.

`gridfilter` comes after each search, `detail.count` being how many rows show. With `@vera-components/table`'s checkboxes, put the header's in step there:

```js
grid.addEventListener('gridfilter', () => syncSelection(table));
```

Import this entry first, or alone: the tag is taken once. With no script the field filters nothing, so put it in a form that asks your server. Rows the server
keeps to itself are not found here: filter there, and leave the mark off the field.

## Many rows

Every row is in the page, so the browser's own search, printing, sorting and "select all" reach them all. For tens of thousands, **show pages**, or
let a search on your server narrow them. So that a screen reader hears how many there are and which it is on, write `aria-rowcount` on the table, and
`aria-rowindex` on each `<tr>`, the header's being 1:

```html
<table aria-rowcount="10001">
  <thead><tr aria-rowindex="1">…</tr></thead>
  <tbody><tr aria-rowindex="201" data-key="…">…</tr>…</tbody>
</table>
```

**`content-visibility: auto` does nothing on a `<tr>` or a `<tbody>`**: CSS leaves the inner boxes of a table out of it. Giving them another `display` to
have it takes the columns apart, and can take the table from a screen reader. Rows that are in the page only near what is seen are not here: the arrows, Page Down
and Ctrl+End go through the rows there are. For a long list that is read and not edited in cells, `@vera-components/virtual-list` does that.

## Events

On the element, bubbling. `detail` is `{ key, column, cell, before, value }`: the row's and the header's `data-key`, the cell, what it held and
what was typed.

- `beforecelledit`: `preventDefault()` leaves the cell closed.
- `celledit`: kept, and different from before.
- `celleditcancel`: typed and not kept, other than by Escape. `detail.reason` is `left`, `removed` or `disconnected`.

The field's own `input` and `change` reach your listeners on the element too. It is in no form.

## Not here

- **`colspan` and `rowspan`**: such a table is left a plain one, and development says so. A body row of one cell across all ("No orders") is fine.
- Virtual rows, ranges of cells, copy and paste.
- A filter under a tag of your own (`./element`), and one by a number or a date: hide the rows yourself, by `hidden`.
- **If you scroll while a cell is open**, its field follows the cell and is not cut off at the edge of the scroller.

## The tag, `<vera-data-grid>`

```js
import '@vera-components/data-grid';

document.body.innerHTML = `
  <vera-data-grid>
    <table>
      <caption>Orders</caption>
      <thead><tr><th data-key="name">Customer</th><th data-key="total" data-editable="number">Total</th></tr></thead>
      <tbody>
        <tr data-key="1"><th scope="row">Ada</th><td data-value="1204.5">$1,204.50</td></tr>
        <tr data-key="2"><th scope="row">Grace</th><td data-value="99">$99.00</td></tr>
      </tbody>
    </table>
  </vera-data-grid>`;

document.querySelector('vera-data-grid').addEventListener('celledit', ({ detail }) => {
  detail.cell.setAttribute('data-value', detail.value);
  detail.cell.textContent = `$${detail.value}`;
});
```

## As one file you can edit

`@vera-components/data-grid/kit` is `<vera-data-grid>` as one readable file, `kit/vera-data-grid.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/data-grid/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/data-grid/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-data-grid>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/data-grid/behavior` and `@vera-components/data-grid/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/data-grid` or the kit file.
`./behavior` (`FILTERS`, `options`, `setup`, `setupWith`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.

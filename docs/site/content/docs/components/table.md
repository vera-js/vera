---
title: Table
entry-id: veratable1
entry-type: component
status: published
summary: A look for your own table, with sorting, row selection and columns that people can resize or move.
package: table
---
## Write it

Add `data-vera-table` to your own `<table>`. There is no element to wrap around it.

```html
<table data-vera-table data-vera-zebra>
  <caption>Orders</caption>
  <thead>
    <tr><th scope="col">Customer</th><th scope="col" data-vera-numeric>Total</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">Ada</th><td data-vera-numeric>$1,204.50</td></tr>
    <tr><th scope="row">Grace</th><td data-vera-numeric>$99.00</td></tr>
  </tbody>
</table>
```

- `data-vera-zebra` shades every other row.
- `data-vera-numeric` lines numbers up at the end. Write it on the header and on each cell below it.
- `data-vera-density` is `compact` or `comfortable`. `data-vera-borders` is `all` or `none`.

## Let people sort it

Put a button marked `sort` in the header. A press sorts by that column, and a second press turns the order around.

```html
<th scope="col"><button type="button" data-vera-part="sort">Total</button></th>
```

Text such as "$1,204.50" doesn't sort as a number. Give the real value with `<data>`, or with `<time>` for a date.

```html
<td><time datetime="2026-11-28">28 November</time></td>
<td data-vera-numeric><data value="1204.5">$1,204.50</data></td>
```

After you add rows, call `sort(header, 'descending')` from the package to put them in place. A table with a `rowspan` in its body can't be sorted.

## Sort on the server

Write `data-vera-sort="manual"` on the table. A press then only tells you, and your code loads the rows and sets `aria-sort`.

```js
table.addEventListener('beforetablesort', ({ detail }) => {
  load({ sort: detail.header.id, direction: detail.direction });
});
```

## Let people select rows

Put your own checkboxes in the table, each with a name of its own.

```html
<thead><tr><th><input type="checkbox" data-vera-part="all-check" aria-label="Select all orders"></th>…</tr></thead>
<tbody><tr><td><input type="checkbox" data-vera-part="row-check" name="order" value="1042" aria-label="Order 1042"></td>…</tr></tbody>
```

The table sends `tableselect`, and `detail.selected` is every checked box. If your code adds, removes or checks rows, call `syncSelection(table)` from the package afterwards.

## Show a row's details

Put a button marked `expand` in the row, and the details in the next row, marked `detail`.

```html
<tr>
  <td><button type="button" data-vera-part="expand" aria-expanded="false" aria-label="Details of order 1042"></button></td>
  <td>Ada</td>
</tr>
<tr data-vera-part="detail" hidden><td colspan="2">Two books, sent on 28 November</td></tr>
```

- A press shows the details, and another hides them. The button's plus or minus sign is drawn for you.
- Leave out `hidden`, and write `aria-expanded="true"`, to start with the details open.
- Sorting keeps the details with their row.

`tableexpand` comes after a press, with `row` and `open` in `detail`. To open a row from your code, call `expand(row, true)` from the package.

To load the details at the first press, stop `beforetableexpand`, add the row, and open it.

```js
import { expand } from '@vera-components/table';

table.addEventListener('beforetableexpand', async (event) => {
  const { row, open } = event.detail;
  if (!open || row.nextElementSibling?.matches('[data-vera-part="detail"]')) return;
  event.preventDefault();
  row.insertAdjacentHTML('afterend', await detailsOf(row));
  expand(row, true);
});
```

## Scroll a wide table

Put it in `<div data-vera-table-scroll>`. Tab can then reach the box, and the arrow keys scroll it.

`data-vera-sticky` on the table keeps the `header`, the first `column`, or both (`header column`) in view. For the header to stick inside the box, give the box a `max-block-size`.

To move through cells with the arrow keys and edit them, use a [data grid](/docs/components/data-grid).

## Stack the cells where it is narrow

Add `data-vera-stacked` to a table in the scrolling box. When the box is narrower than 30em, about 480 pixels, each row becomes a block, with one cell on a line under its column's name.

```html
<div data-vera-table-scroll>
  <table data-vera-table data-vera-stacked>…</table>
</div>
```

- Use it for rows that people read one at a time, such as orders. To compare rows, let the table scroll.
- The name is the header's text. Write `abbr` on the `<th>` for a shorter one, or when the header holds more than its name.
- After your code adds the table or rows, or changes a header, call `syncStacked(table)` from the package. Until then the table scrolls and doesn't stack.
- A table with a `rowspan` in its body never stacks, and neither does one in a data grid.

## Let people resize columns

Import `@vera-components/table/resize` beside the package, and write a handle in each header.

```html
<th scope="col">Customer
  <span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Column width"></span>
</th>
```

- People drag the handle, or use the arrow keys on it. A key changes the width by 10 pixels, or 50 with Shift.
- A double click or Enter gives every column back the width from your CSS.
- `min-width` and `max-width` on the `<th>`, in pixels, are the limits. Without them, a column is at least 40 pixels wide.
- The table grows and shrinks with the column, so put it in the scrolling box.

`tableresize` comes after each change. To keep the widths, save `detail.widths`, and write them in the page the next time, with their sum as the table's width.

```html
<table data-vera-table style="table-layout: fixed; width: 420px; overflow-wrap: break-word">
  <colgroup><col style="width: 180px"><col style="width: 240px"></colgroup>
  …
</table>
```

## Let people move columns

Import `@vera-components/table/move` beside the package, and write `data-vera-movable` on each header that may move.

```html
<thead><tr>
  <th scope="col">Order</th>
  <th scope="col" data-vera-movable><button type="button" data-vera-part="sort">Customer</button></th>
  <th scope="col" data-vera-movable><button type="button" data-vera-part="sort">Total</button></th>
</tr></thead>
```

- People drag the header, or press Shift with Left or Right while the focus is in it. For the keys, the header needs something that takes the focus, such as its sort button.
- A header without `data-vera-movable` stays where it is, and no column passes it.
- Rows that you add later need their cells in the new order.
- A table with a `colspan` or `rowspan` can't be changed. A body row that is one cell across the whole table is fine.

`tablecolumnmove` comes after a move, with `header`, `from` and `to` in `detail`. To put back an order that you saved, call `moveColumn(header, to)` from the same import. Places count from 0.

If a framework draws the rows, cancel `beforetablecolumnmove` and change your own list of columns. Once it is drawn, call `sayColumn(header)`, so that a screen reader hears where the column went.

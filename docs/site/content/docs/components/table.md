---
title: Table
entry-id: veratable1
entry-type: component
status: published
summary: A look for your own table, with sorting and row selection when you want them.
package: table
---
## Write it

Add `data-vera-table` to your own `<table>`. There is no element to wrap around it.

```html
<table data-vera-table data-zebra>
  <caption>Orders</caption>
  <thead>
    <tr><th scope="col">Customer</th><th scope="col" data-numeric>Total</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">Ada</th><td data-numeric>$1,204.50</td></tr>
    <tr><th scope="row">Grace</th><td data-numeric>$99.00</td></tr>
  </tbody>
</table>
```

- `data-zebra` shades every other row.
- `data-numeric` lines numbers up at the end. Write it on the header and on each cell below it.
- `data-density` is `compact` or `comfortable`. `data-borders` is `all` or `none`.

## Let people sort it

Put a button marked `sort` in the header. A press sorts by that column, and a second press turns the order around.

```html
<th scope="col"><button type="button" data-vera-part="sort">Total</button></th>
```

Text such as "$1,204.50" doesn't sort as a number. Give the real value with `<data>`, or with `<time>` for a date.

```html
<td><time datetime="2026-11-28">28 November</time></td>
<td data-numeric><data value="1204.5">$1,204.50</data></td>
```

After you add rows, call `sort(header, 'descending')` from the package to put them in place. A table with a `rowspan` in its body can't be sorted.

## Sort on the server

Write `data-sort="manual"` on the table. A press then only tells you, and your code loads the rows and sets `aria-sort`.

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

## Scroll a wide table

Put it in `<div data-vera-table-scroll>`. Tab can then reach the box, and the arrow keys scroll it.

`data-sticky` on the table keeps the `header`, the first `column`, or both (`header column`) in view. For the header to stick inside the box, give the box a `max-block-size`.

To move through cells with the arrow keys and edit them, use a [data grid](/docs/components/data-grid).

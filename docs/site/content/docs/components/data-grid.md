---
title: Data grid
entry-id: veradatagr
entry-type: component
status: published
summary: A table whose cells people can move through with the arrow keys and edit in place.
package: data-grid
---
## Write it

Put your own `<table>` inside `<vera-data-grid>`, and mark the columns that can be edited.

```html
<vera-data-grid>
  <table>
    <caption>Orders</caption>
    <thead><tr><th data-key="name">Customer</th><th data-key="total" data-editable="number">Total</th></tr></thead>
    <tbody>
      <tr data-key="1"><th scope="row">Ada</th><td data-value="1204.5">$1,204.50</td></tr>
      <tr data-key="2"><th scope="row">Grace</th><td data-value="99">$99.00</td></tr>
    </tbody>
  </table>
</vera-data-grid>
```

- `data-key` names a row or a column in the events.
- `data-value` is what people edit when the cell shows something else.
- The look is the [table](/docs/components/table)'s. Import that package too, and add `data-vera-table` to the `<table>`.

If people only read the rows, use a plain table. It is easier with a screen reader.

## Keep what was typed

The grid never changes your table. It sends `celledit`, and your code writes the new value.

```js
document.querySelector('vera-data-grid').addEventListener('celledit', ({ detail }) => {
  detail.cell.setAttribute('data-value', detail.value);
  detail.cell.textContent = `$${detail.value}`;
});
```

`detail` also has the row's `key`, the `column`, and the value `before`. To keep a cell closed, call `preventDefault()` on `beforecelledit`.

## Know the keys

- The arrow keys move one cell. Home and End go to the ends of the row.
- Enter, F2, a double click or a letter opens a cell. Delete empties it.
- In an open cell, Enter keeps the value and goes down. Tab keeps it and goes to the next cell that can be edited. Escape puts the old value back.
- Tab leaves the grid when no cell is open.

## Choose the kind of field

`data-editable` on a header is the input's type: `number`, `date`, or empty for text. For a list of choices, or an input with `min` or `required`, write the field yourself.

```html
<th data-key="state" data-editable>State
  <template data-vera-part="editor"><select><option>Open</option><option>Done</option></select></template>
</th>
```

A value that the field refuses is not kept. The cell stays open and shows the browser's message.

## Leave one cell out

Write `data-editable="false"` on that cell.

## Search the rows

Import `@vera-components/data-grid/filter` in place of the plain package, before any other import of it. Then write a field marked `search`.

```html
<vera-data-grid>
  <label>Search <input type="search" data-vera-part="search"></label>
  <table>
    <caption>People</caption>
    <thead><tr><th>Name</th><th>City</th></tr></thead>
    <tbody>
      <tr data-key="1"><td>Zoé</td><td>Lyon</td></tr>
      <tr data-key="2"><td>Bo</td><td>Oslo</td></tr>
      <tr data-vera-part="empty" hidden><td colspan="2">Nobody by that name</td></tr>
    </tbody>
  </table>
</vera-data-grid>
```

- A row stays when its cells hold every typed word, in any order. Case and accents don't matter.
- A field inside a header searches that column only. Several fields narrow the rows together.
- The row marked `empty` shows when nothing is found.
- A screen reader hears how many rows were found. `count-label` and `empty-label` change the words.
- Enter in the field doesn't send the form around it.

`gridfilter` comes after each search, with the number of rows in `detail.count`. If the table has checkboxes, call the table's `syncSelection(table)` there.

It searches only the rows in the page. For rows that your server keeps, filter on the server and leave the mark off the field.

## Let people resize or move columns

Both come from the [table](/docs/components/table). Import `@vera-components/table/resize` or `@vera-components/table/move`, add `data-vera-table` to the `<table>`, and write the handle or `data-vera-movable` as that page shows.

- To resize from the keyboard, press Enter or F2 on the header. The arrow keys then change the width, and Escape goes back to the header. If the header has a sort button too, Tab goes on from it to the handle.
- To move a column, press Shift with Left or Right on its header.

## Show very many rows

Every row is in the page, so printing and the browser's own search reach them all. For tens of thousands, show one page of them at a time. Write `aria-rowcount` on the table and `aria-rowindex` on each `<tr>`, so that a screen reader knows which rows these are.

For a long list that people only read, use a [virtual list](/docs/components/virtual-list).

## Know what it can't do

A table with `colspan` or `rowspan` stays a plain table, but a body row that is one cell across is fine. Choosing a block of cells, and copy and paste, are not included.

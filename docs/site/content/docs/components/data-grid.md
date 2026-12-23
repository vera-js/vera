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

## Know what it can't do

A table with `colspan` or `rowspan` stays a plain table. Filtering, copy and paste, and moving columns are not included.
